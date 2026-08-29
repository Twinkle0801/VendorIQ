"""Pydantic schemas for user-defined procurement requirements."""
from typing import Literal

from pydantic import BaseModel, Field

RequirementType = Literal["numeric", "textual"]
NumericOperator = Literal["lte", "gte", "eq", "contains", "exists"]


class RequirementCreate(BaseModel):
    """A single requirement as submitted by the user."""

    requirement_type: RequirementType
    field: str = Field(..., description="Vendor field path (numeric) or free-text need (textual)")
    operator: NumericOperator | None = Field(None, description="Required for numeric requirements")
    value: str | float | int
    weight: int = Field(1, ge=1, le=5)
    mandatory: bool = False


class Requirement(RequirementCreate):
    id: str


class RequirementSetCreate(BaseModel):
    requirements: list[RequirementCreate]
