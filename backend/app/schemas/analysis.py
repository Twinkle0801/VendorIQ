"""Pydantic schemas for the decision engine output (the Analysis Dashboard)."""
from datetime import datetime

from pydantic import BaseModel, Field

from app.schemas.risk import Risk

CATEGORY_WEIGHTS: dict[str, float] = {
    "price": 0.25,
    "technical_fit": 0.25,
    "sla": 0.20,
    "implementation": 0.15,
    "support": 0.10,
    "contract_terms": 0.05,
}


class CategoryScore(BaseModel):
    category: str
    score: float = Field(..., ge=0, le=100)
    weight: float
    explanation: str | None = None


class ScoreBreakdown(BaseModel):
    categories: list[CategoryScore]
    overall_score: float = Field(..., ge=0, le=100)


class RequirementResult(BaseModel):
    requirement_id: str
    field: str
    mandatory: bool
    matched: bool
    match_quality: str  # "yes" | "partial" | "no"
    vendor_value: str | float | int | None = None
    evidence_snippet: str | None = None


class VendorAnalysis(BaseModel):
    vendor_id: str
    vendor_name: str
    score_breakdown: ScoreBreakdown
    disqualified: bool
    disqualification_reasons: list[str] = Field(default_factory=list)
    requirement_results: list[RequirementResult] = Field(default_factory=list)
    risks: list[Risk] = Field(default_factory=list)
    missing_fields: list[str] = Field(default_factory=list)


class DecisionSummary(BaseModel):
    recommended_vendor_id: str | None
    recommended_vendor_name: str | None
    overall_score: float | None
    requirements_satisfied: str
    main_strengths: list[str] = Field(default_factory=list)
    main_risks: list[str] = Field(default_factory=list)
    missing_information: list[str] = Field(default_factory=list)
    recommended_next_action: str


class DashboardResult(BaseModel):
    vendors: list[VendorAnalysis]
    ranking: list[str]  # vendor_ids, highest score first
    decision_summary: DecisionSummary
    generated_at: datetime


class AnalysisHistoryEntry(BaseModel):
    """Lightweight summary of one past /analyze run, for GET /analysis/history.

    Derived entirely from an already-persisted AnalysisResult row -- no new
    data is captured for this, it's just a smaller view over the same
    DashboardResult snapshot plus the row's own current/historical state.
    """

    id: str
    created_at: datetime
    superseded_at: datetime | None
    is_current: bool
    recommended_vendor_name: str | None
    overall_score: float | None
    vendor_count: int
