"""Pydantic schemas for detected procurement risks."""
from typing import Literal

from pydantic import BaseModel

RiskCategory = Literal["financial", "technical", "operational", "contractual"]
RiskSeverity = Literal["low", "medium", "high"]
RiskSource = Literal["rule-based", "ai-detected"]


class Risk(BaseModel):
    vendor_id: str
    category: RiskCategory
    severity: RiskSeverity
    description: str
    evidence_snippet: str | None = None
    source: RiskSource
