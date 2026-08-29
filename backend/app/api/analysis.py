"""Analysis (decision engine) endpoints.

Matching, risk detection, scoring, and recommendation are built in Phases
2-4. For now these routes exist so the frontend has stable contracts to
build against.
"""
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from app.db.database import get_db
from app.db.models import AnalysisResult
from app.schemas.analysis import DashboardResult

router = APIRouter(tags=["analysis"])


@router.post("/analyze")
def run_analysis() -> None:
    raise HTTPException(
        status_code=501,
        detail="The decision engine (matching, risk, scoring, recommendation) lands in Phases 2-4.",
    )


@router.get("/dashboard", response_model=DashboardResult | None)
def get_dashboard(db: Session = Depends(get_db)) -> dict | None:
    latest = (
        db.query(AnalysisResult).order_by(AnalysisResult.created_at.desc()).first()
    )
    return latest.result if latest else None
