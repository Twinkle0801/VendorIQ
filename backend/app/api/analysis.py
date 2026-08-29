"""Analysis (decision engine) endpoints.

POST /analyze runs the full pipeline: AI vendor-profile extraction ->
deterministic + AI-assisted requirement matching -> hybrid risk detection ->
deterministic scoring -> ranking -> recommendation -> persisted
AnalysisResult. GET /dashboard returns the current (non-superseded)
persisted result. GET /analysis/history and /analysis/history/{id} expose
every past run -- see AnalysisResult's docstring for the current/historical
model (Phase 6).
"""
import logging
import uuid
from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from app.config import get_settings
from app.db.database import get_db
from app.db.models import AnalysisResult
from app.db.models import Requirement as RequirementModel
from app.db.models import Vendor
from app.schemas.analysis import AnalysisHistoryEntry, DashboardResult, RequirementResult
from app.schemas.risk import Risk
from app.schemas.vendor import VendorProfile
from app.services.extraction_service import extract_vendor_profile
from app.services.matching_service import match_numeric_requirement, match_textual_requirements
from app.services.recommendation_service import build_recommendation
from app.services.risk_service import detect_ai_risks, detect_rule_based_risks
from app.services.scoring_service import rank_vendors, score_all_vendors

logger = logging.getLogger("vendoriq")

router = APIRouter(tags=["analysis"])


@router.post("/analyze", response_model=DashboardResult)
def run_analysis(db: Session = Depends(get_db)) -> DashboardResult:
    settings = get_settings()
    if not settings.ai_configured:
        raise HTTPException(
            status_code=503,
            detail="AI is not configured. Set GEMINI_API_KEY in backend/.env to enable analysis.",
        )

    vendors = db.query(Vendor).filter(Vendor.processing_status == "success").all()
    if not vendors:
        raise HTTPException(
            status_code=400,
            detail="No successfully processed vendor proposals to analyze. Upload at least one PDF first.",
        )

    requirements = db.query(RequirementModel).all()
    if not requirements:
        # Without requirements, every requirement-driven score category
        # would be a vacuous 100 and every vendor would look artificially
        # "fully qualified" -- that's a misleading decision, not a real one.
        raise HTTPException(
            status_code=400,
            detail="Procurement requirements must be defined before running vendor analysis.",
        )

    numeric_requirements = [r for r in requirements if r.requirement_type == "numeric"]
    textual_requirements = [r for r in requirements if r.requirement_type == "textual"]

    profiles: dict[str, VendorProfile] = {}
    requirement_results_by_vendor: dict[str, list[RequirementResult]] = {}
    risks_by_vendor: dict[str, list[Risk]] = {}

    for vendor in vendors:
        try:
            profiles[vendor.id] = _ensure_profile(vendor, db)

            numeric_results = [
                match_numeric_requirement(r, profiles[vendor.id]) for r in numeric_requirements
            ]
            textual_results = match_textual_requirements(vendor, textual_requirements)
            requirement_results_by_vendor[vendor.id] = numeric_results + textual_results

            rule_risks = detect_rule_based_risks(
                vendor, profiles[vendor.id], requirement_results_by_vendor[vendor.id]
            )
            ai_risks = detect_ai_risks(vendor)
            risks_by_vendor[vendor.id] = rule_risks + ai_risks

        except Exception:
            # One vendor's unexpected failure must not corrupt the whole
            # analysis -- give it a degraded-but-honest result and continue.
            logger.exception("Unexpected error analyzing vendor %s", vendor.id)
            profiles.setdefault(vendor.id, VendorProfile())
            requirement_results_by_vendor.setdefault(vendor.id, [])
            risks_by_vendor[vendor.id] = [
                Risk(
                    vendor_id=vendor.id,
                    category="operational",
                    severity="medium",
                    description="Analysis could not be fully completed for this vendor due to an internal error.",
                    evidence_snippet=None,
                    source="rule-based",
                )
            ]

    vendor_analyses = score_all_vendors(
        vendors, profiles, requirement_results_by_vendor, risks_by_vendor
    )
    ranking = rank_vendors(vendor_analyses)
    decision_summary = build_recommendation(vendor_analyses)

    dashboard_result = DashboardResult(
        vendors=vendor_analyses,
        ranking=ranking,
        decision_summary=decision_summary,
        generated_at=datetime.now(timezone.utc),
    )

    _supersede_current_analysis(db)
    db.add(AnalysisResult(id=str(uuid.uuid4()), result=dashboard_result.model_dump(mode="json")))
    db.commit()

    return dashboard_result


def _supersede_current_analysis(db: Session) -> None:
    """Marks any existing current run (superseded_at IS NULL) as superseded.

    Called right before a new run is persisted, so at most one row is ever
    current at a time -- the invariant GET /dashboard and the history list
    both rely on. Historical rows are never deleted, only marked."""
    now = datetime.now(timezone.utc)
    for analysis in db.query(AnalysisResult).filter(AnalysisResult.superseded_at.is_(None)).all():
        analysis.superseded_at = now


def _ensure_profile(vendor: Vendor, db: Session) -> VendorProfile:
    """Extracts and persists the vendor's profile if it doesn't already
    have one. Extraction only depends on raw_text, which never changes
    after upload, so a vendor already analyzed in a prior run is not
    re-extracted -- this avoids redundant LLM calls on repeat analyses."""
    if vendor.profile:
        return VendorProfile.model_validate(vendor.profile)

    outcome = extract_vendor_profile(vendor.raw_text)
    if not outcome.ok or outcome.profile is None:
        logger.warning("Profile extraction failed for vendor %s: %s", vendor.id, outcome.error)
        return VendorProfile()

    vendor.profile = outcome.profile.model_dump(mode="json")
    if outcome.vendor_name:
        vendor.vendor_name = outcome.vendor_name
    db.add(vendor)
    db.commit()
    db.refresh(vendor)
    return outcome.profile


@router.get("/dashboard", response_model=DashboardResult | None)
def get_dashboard(db: Session = Depends(get_db)) -> dict | None:
    current = (
        db.query(AnalysisResult)
        .filter(AnalysisResult.superseded_at.is_(None))
        .order_by(AnalysisResult.created_at.desc())
        .first()
    )
    return current.result if current else None


def _history_entry(analysis: AnalysisResult) -> AnalysisHistoryEntry:
    """Derives a lightweight history-list entry from one persisted row's
    full DashboardResult snapshot -- no extra data is stored for this."""
    result = analysis.result
    decision_summary = result.get("decision_summary", {})
    return AnalysisHistoryEntry(
        id=analysis.id,
        created_at=analysis.created_at,
        superseded_at=analysis.superseded_at,
        is_current=analysis.superseded_at is None,
        recommended_vendor_name=decision_summary.get("recommended_vendor_name"),
        overall_score=decision_summary.get("overall_score"),
        vendor_count=len(result.get("vendors", [])),
    )


@router.get("/analysis/history", response_model=list[AnalysisHistoryEntry])
def list_analysis_history(db: Session = Depends(get_db)) -> list[AnalysisHistoryEntry]:
    """Every past /analyze run, newest first -- current and superseded
    alike. Nothing is ever deleted from this list; see AnalysisResult's
    docstring."""
    analyses = db.query(AnalysisResult).order_by(AnalysisResult.created_at.desc()).all()
    return [_history_entry(a) for a in analyses]


@router.get("/analysis/history/{analysis_id}", response_model=DashboardResult)
def get_analysis_history_detail(analysis_id: str, db: Session = Depends(get_db)) -> dict:
    analysis = db.get(AnalysisResult, analysis_id)
    if analysis is None:
        raise HTTPException(status_code=404, detail="Analysis run not found.")
    return analysis.result
