"""SQLAlchemy ORM models.

Nested/variable-shape data (extracted fields, risks, score breakdowns) is
stored as JSON columns rather than fully normalized tables -- this keeps the
schema simple for the hackathon while the JSON matches the Pydantic schemas
in app/schemas, which is what the API actually validates against.
"""
from datetime import datetime, timezone

from sqlalchemy import JSON, Boolean, DateTime, Float, Integer, String, Text
from sqlalchemy.orm import Mapped, mapped_column

from app.db.database import Base


def _utcnow() -> datetime:
    return datetime.now(timezone.utc)


class Vendor(Base):
    """A single uploaded vendor proposal, its extracted text, and (later)
    its AI-extracted profile."""

    __tablename__ = "vendors"

    id: Mapped[str] = mapped_column(String, primary_key=True)

    # Placeholder derived from the filename until Phase 2's AI extraction
    # fills in the real company name from the proposal text.
    vendor_name: Mapped[str] = mapped_column(String, nullable=False)

    source_file: Mapped[str] = mapped_column(String, nullable=False)  # display name only
    stored_filename: Mapped[str] = mapped_column(String, nullable=False)  # server-generated, on-disk name

    page_count: Mapped[int] = mapped_column(Integer, default=0)
    character_count: Mapped[int] = mapped_column(Integer, default=0)
    word_count: Mapped[int] = mapped_column(Integer, default=0)

    raw_text: Mapped[str] = mapped_column(Text, nullable=False, default="")
    # [{"page_number": 1, "text": "..."}, ...]
    pages: Mapped[list | None] = mapped_column(JSON, nullable=True)

    processing_status: Mapped[str] = mapped_column(String, nullable=False)  # success | no_extractable_text | failed
    error_message: Mapped[str | None] = mapped_column(Text, nullable=True)

    # Structured extraction output (VendorProfile schema): fields, features,
    # conditions, missing_fields, extraction_completeness. Filled in Phase 2.
    profile: Mapped[dict | None] = mapped_column(JSON, nullable=True)

    created_at: Mapped[datetime] = mapped_column(DateTime, default=_utcnow)


class Requirement(Base):
    """A single user-defined procurement requirement."""

    __tablename__ = "requirements"

    id: Mapped[str] = mapped_column(String, primary_key=True)
    requirement_type: Mapped[str] = mapped_column(String, nullable=False)  # numeric | textual
    field: Mapped[str] = mapped_column(String, nullable=False)
    operator: Mapped[str | None] = mapped_column(String, nullable=True)  # numeric only
    value: Mapped[str] = mapped_column(String, nullable=False)  # stored as text, parsed by type
    weight: Mapped[int] = mapped_column(Integer, default=1)
    mandatory: Mapped[bool] = mapped_column(Boolean, default=False)

    created_at: Mapped[datetime] = mapped_column(DateTime, default=_utcnow)


class AnalysisResult(Base):
    """One full decision-engine output (a DashboardResult) from a single
    /analyze run.

    Every successful run is kept -- rows are never deleted. `superseded_at`
    is NULL for exactly the current run (the one GET /dashboard serves) and
    set the moment a run is superseded, either by a fresh /analyze or by an
    invalidating vendor-delete/requirements-save. Non-null rows remain
    available via GET /analysis/history for run comparison.
    """

    __tablename__ = "analysis_results"

    id: Mapped[str] = mapped_column(String, primary_key=True)
    result: Mapped[dict] = mapped_column(JSON, nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=_utcnow)
    superseded_at: Mapped[datetime | None] = mapped_column(DateTime, nullable=True, default=None)
