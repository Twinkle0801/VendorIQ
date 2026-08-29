"""Vendor proposal endpoints: PDF upload/ingestion and listing.

AI-based vendor information extraction is Phase 2 -- this router only
handles safe upload, storage, and PyMuPDF text extraction.
"""
import logging
import re
import uuid
from datetime import datetime, timezone
from pathlib import Path

from fastapi import APIRouter, Depends, File, HTTPException, UploadFile
from sqlalchemy.orm import Session

from app.config import UPLOAD_DIR
from app.db.database import get_db
from app.db.models import AnalysisResult, Vendor
from app.schemas.vendor import (
    VendorDeleteResponse,
    VendorSummary,
    VendorUploadResponse,
    VendorUploadResult,
)
from app.services.pdf_service import extract_pdf

logger = logging.getLogger("vendoriq")

router = APIRouter(prefix="/vendors", tags=["vendors"])

MAX_FILE_SIZE_BYTES = 20 * 1024 * 1024  # 20 MB
PDF_MAGIC_BYTES = b"%PDF"

NO_TEXT_MESSAGE = "This PDF appears to be scanned or image-based; no text could be extracted."


def _safe_display_name(filename: str | None) -> str:
    """Strip any path component from a user-supplied filename.

    Used for display only -- it is never used to build a filesystem path.
    The file on disk always gets a server-generated UUID name instead.
    """
    return Path(filename or "unnamed.pdf").name or "unnamed.pdf"


def _derive_vendor_name(display_name: str) -> str:
    """Placeholder vendor name until Phase 2's AI extraction fills in the
    real company name from the proposal text."""
    stem = Path(display_name).stem
    words = [w for w in re.split(r"[_\-\s]+", stem) if w]
    return " ".join(words) if words else "Unnamed Vendor"


@router.get("", response_model=list[VendorSummary])
def list_vendors(db: Session = Depends(get_db)) -> list[Vendor]:
    return db.query(Vendor).order_by(Vendor.created_at.desc()).all()


@router.delete("/{vendor_id}", response_model=VendorDeleteResponse)
def delete_vendor(vendor_id: str, db: Session = Depends(get_db)) -> VendorDeleteResponse:
    """Deletes one vendor's DB record, extracted data, and uploaded file.

    Only this vendor is touched -- every other vendor row and its file are
    left untouched. Any persisted analysis snapshot that mentions this
    vendor is also invalidated (see `_invalidate_stale_analysis`) so a
    deleted vendor can never reappear via GET /dashboard.
    """
    vendor = db.get(Vendor, vendor_id)
    if vendor is None:
        raise HTTPException(status_code=404, detail="Vendor not found.")

    stored_filename = vendor.stored_filename

    _invalidate_stale_analysis(db, vendor_id)
    db.delete(vendor)
    db.commit()

    try:
        (UPLOAD_DIR / stored_filename).unlink(missing_ok=True)
    except OSError:
        logger.warning(
            "Vendor %s deleted from the database, but its uploaded file %r "
            "could not be removed from disk.",
            vendor_id,
            stored_filename,
        )

    return VendorDeleteResponse(vendor_id=vendor_id)


def _invalidate_stale_analysis(db: Session, vendor_id: str) -> None:
    """Marks the current AnalysisResult snapshot as superseded if it
    includes the vendor being removed.

    AnalysisResult stores the whole DashboardResult as one frozen JSON blob
    per run rather than normalized per-vendor rows (see its model docstring),
    so there is no way to strike just one vendor out of an existing snapshot
    without recomputing scores/ranking/recommendation that were built by
    comparing it against the others. Superseding the snapshot instead is
    the safe option: GET /dashboard reverts to "no analysis yet" and the
    next POST /analyze regenerates a correct one from the vendors that
    remain, untouched -- but the superseded run stays available in history
    (Phase 6) rather than being destroyed. Only the current row is ever
    touched here; already-historical rows are left exactly as they are.
    """
    current = db.query(AnalysisResult).filter(AnalysisResult.superseded_at.is_(None)).first()
    if current is None:
        return
    vendor_ids = {v.get("vendor_id") for v in current.result.get("vendors", [])}
    if vendor_id in vendor_ids:
        current.superseded_at = datetime.now(timezone.utc)


@router.post("/upload", response_model=VendorUploadResponse)
async def upload_vendor_proposals(
    files: list[UploadFile] = File(...), db: Session = Depends(get_db)
) -> VendorUploadResponse:
    if not files:
        raise HTTPException(status_code=400, detail="No files were provided.")

    results: list[VendorUploadResult] = []
    for upload in files:
        try:
            results.append(await _process_upload(upload, db))
        except Exception:
            # A single unexpected failure must not take down the whole batch.
            logger.exception("Unexpected error processing upload %r", upload.filename)
            db.rollback()
            results.append(
                VendorUploadResult(
                    source_file=_safe_display_name(upload.filename),
                    processing_status="failed",
                    message="An unexpected error occurred while processing this file.",
                )
            )

    return VendorUploadResponse(vendors=results)


async def _process_upload(upload: UploadFile, db: Session) -> VendorUploadResult:
    display_name = _safe_display_name(upload.filename)

    if Path(display_name).suffix.lower() != ".pdf":
        return VendorUploadResult(
            source_file=display_name,
            processing_status="rejected",
            message="Only PDF files are accepted.",
        )

    content = await upload.read()

    if len(content) == 0:
        return VendorUploadResult(
            source_file=display_name, processing_status="rejected", message="File is empty."
        )

    if len(content) > MAX_FILE_SIZE_BYTES:
        return VendorUploadResult(
            source_file=display_name,
            processing_status="rejected",
            message=f"File exceeds the {MAX_FILE_SIZE_BYTES // (1024 * 1024)}MB limit.",
        )

    if not content.startswith(PDF_MAGIC_BYTES):
        return VendorUploadResult(
            source_file=display_name,
            processing_status="rejected",
            message="File does not appear to be a valid PDF.",
        )

    # The stored filename is fully server-generated -- the original filename
    # never touches the filesystem, which rules out path traversal.
    stored_filename = f"{uuid.uuid4().hex}.pdf"
    stored_path = UPLOAD_DIR / stored_filename
    try:
        UPLOAD_DIR.mkdir(parents=True, exist_ok=True)
        stored_path.write_bytes(content)
    except OSError:
        logger.exception("Failed to write uploaded file for %r", display_name)
        return VendorUploadResult(
            source_file=display_name,
            processing_status="failed",
            message="Could not save the uploaded file.",
        )

    extraction = extract_pdf(content)
    if extraction.status == "failed":
        logger.warning("Extraction failed for %r: %s", display_name, extraction.error_message)

    vendor = Vendor(
        id=str(uuid.uuid4()),
        vendor_name=_derive_vendor_name(display_name),
        source_file=display_name,
        stored_filename=stored_filename,
        page_count=extraction.page_count,
        character_count=extraction.character_count,
        word_count=extraction.word_count,
        raw_text=extraction.raw_text,
        pages=[{"page_number": p.page_number, "text": p.text} for p in extraction.pages],
        processing_status=extraction.status,
        error_message=extraction.error_message,
    )
    db.add(vendor)
    db.commit()
    db.refresh(vendor)

    message = None
    if extraction.status == "no_extractable_text":
        message = NO_TEXT_MESSAGE
    elif extraction.status == "failed":
        message = extraction.error_message or "Text extraction failed."

    return VendorUploadResult(
        vendor_id=vendor.id,
        source_file=display_name,
        processing_status=extraction.status,
        page_count=extraction.page_count,
        character_count=extraction.character_count,
        word_count=extraction.word_count,
        message=message,
    )
