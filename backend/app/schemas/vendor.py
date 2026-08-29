"""Pydantic schemas for vendor proposals and AI-extracted vendor profiles."""
from datetime import datetime
from typing import Literal

from pydantic import BaseModel, Field

SourceType = Literal["explicit", "inferred", "missing"]
ProcessingStatus = Literal["success", "no_extractable_text", "failed"]
UploadStatus = Literal["success", "no_extractable_text", "failed", "rejected"]


class ExtractedField(BaseModel):
    """A single extracted data point, traceable back to the source text.

    Populated by AI extraction in Phase 2 -- unused until then.
    """

    value: str | float | int | bool | None = None
    source_type: SourceType = "missing"
    confidence: float = Field(0.0, ge=0.0, le=1.0)
    snippet: str | None = None


class VendorProfile(BaseModel):
    """Structured, AI-extracted representation of one vendor proposal.

    Populated by AI extraction in Phase 2 -- unused until then.
    """

    fields: dict[str, ExtractedField] = Field(default_factory=dict)
    features: list[str] = Field(default_factory=list)
    conditions: list[str] = Field(default_factory=list)
    missing_fields: list[str] = Field(default_factory=list)
    extraction_completeness: float = Field(0.0, ge=0.0, le=1.0)


class VendorSummary(BaseModel):
    """Vendor + document-processing information returned by GET /vendors."""

    id: str
    vendor_name: str
    source_file: str
    processing_status: ProcessingStatus
    page_count: int
    character_count: int
    word_count: int
    created_at: datetime

    model_config = {"from_attributes": True}


class VendorUploadResult(BaseModel):
    """Per-file result returned by POST /vendors/upload."""

    vendor_id: str | None = None
    source_file: str
    processing_status: UploadStatus
    page_count: int | None = None
    character_count: int | None = None
    word_count: int | None = None
    message: str | None = None


class VendorUploadResponse(BaseModel):
    vendors: list[VendorUploadResult]


class VendorDeleteResponse(BaseModel):
    """Response for DELETE /vendors/{vendor_id}."""

    vendor_id: str
    deleted: bool = True
