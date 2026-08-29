"""Procurement requirement endpoints.

This is plain CRUD (no AI involved), so it's fully implemented in Phase 0
rather than stubbed -- requirement *matching* against vendors is Phase 3.
"""
import uuid
from datetime import datetime, timezone

from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.db.database import get_db
from app.db.models import AnalysisResult
from app.db.models import Requirement as RequirementModel
from app.schemas.requirement import Requirement, RequirementSetCreate

router = APIRouter(prefix="/requirements", tags=["requirements"])


@router.get("", response_model=list[Requirement])
def list_requirements(db: Session = Depends(get_db)) -> list[RequirementModel]:
    return db.query(RequirementModel).all()


@router.post("", response_model=list[Requirement])
def replace_requirements(
    payload: RequirementSetCreate, db: Session = Depends(get_db)
) -> list[RequirementModel]:
    """Replace the current requirement set with the submitted one.

    Every persisted AnalysisResult was scored against the *previous*
    requirement set -- once that set changes, the old result no longer
    reflects reality. The current run is marked superseded here (not
    deleted) so GET /dashboard correctly reverts to "no analysis yet"
    instead of silently keeping a decision that no longer matches the
    requirements it's shown alongside, while the superseded run stays
    available in history (Phase 6).
    """
    db.query(RequirementModel).delete()
    db.query(AnalysisResult).filter(AnalysisResult.superseded_at.is_(None)).update(
        {"superseded_at": datetime.now(timezone.utc)}
    )

    rows = [
        RequirementModel(
            id=str(uuid.uuid4()),
            requirement_type=req.requirement_type,
            field=req.field,
            operator=req.operator,
            value=str(req.value),
            weight=req.weight,
            mandatory=req.mandatory,
        )
        for req in payload.requirements
    ]
    db.add_all(rows)
    db.commit()
    for row in rows:
        db.refresh(row)
    return rows
