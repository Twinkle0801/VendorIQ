"""Vendor proposal endpoints.

Upload + AI extraction are implemented in Phase 1. For now this router only
exposes read access to whatever is already persisted, so the frontend has a
real endpoint to call while the pipeline is being built.
"""
from fastapi import APIRouter, Depends, HTTPException, UploadFile
from sqlalchemy.orm import Session

from app.db.database import get_db
from app.db.models import Vendor
from app.schemas.vendor import VendorSummary

router = APIRouter(prefix="/vendors", tags=["vendors"])


@router.get("", response_model=list[VendorSummary])
def list_vendors(db: Session = Depends(get_db)) -> list[Vendor]:
    return db.query(Vendor).order_by(Vendor.created_at.desc()).all()


@router.post("/upload")
def upload_vendor_proposals(files: list[UploadFile]) -> None:
    raise HTTPException(
        status_code=501,
        detail="PDF upload and extraction land in Phase 1.",
    )
