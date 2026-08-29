"""Unit tests for deterministic requirement matching (Phase 2).

Numeric matching is pure Python and tested with zero AI dependency.
Textual matching's LLM call is mocked -- these tests never require a real
GEMINI_API_KEY.
"""
from app.db.models import Requirement as RequirementModel
from app.db.models import Vendor
from app.schemas.vendor import ExtractedField, VendorProfile
from app.services import matching_service
from app.services.llm_client import LLMResult
from app.services.matching_service import (
    _TextualMatchBatch,
    _TextualMatchItem,
    match_numeric_requirement,
    match_textual_requirements,
)


def _requirement(**overrides) -> RequirementModel:
    defaults = dict(
        id="req-1",
        requirement_type="numeric",
        field="pricing.total_price",
        operator="lte",
        value="100000",
        weight=1,
        mandatory=False,
    )
    defaults.update(overrides)
    return RequirementModel(**defaults)


def _profile(**fields: ExtractedField) -> VendorProfile:
    return VendorProfile(fields=fields)


def _field(value, source_type="explicit") -> ExtractedField:
    return ExtractedField(value=value, source_type=source_type, confidence=0.9, snippet="quoted text")


def test_numeric_lte_met():
    requirement = _requirement(operator="lte", value="100000")
    profile = _profile(**{"pricing.total_price": _field(85000)})
    result = match_numeric_requirement(requirement, profile)
    assert result.matched is True
    assert result.match_quality == "yes"


def test_numeric_lte_not_met():
    requirement = _requirement(operator="lte", value="100000")
    profile = _profile(**{"pricing.total_price": _field(150000)})
    result = match_numeric_requirement(requirement, profile)
    assert result.matched is False
    assert result.match_quality == "no"


def test_numeric_gte_met():
    requirement = _requirement(field="support.sla_uptime_percent", operator="gte", value="99.9")
    profile = _profile(**{"support.sla_uptime_percent": _field(99.95)})
    result = match_numeric_requirement(requirement, profile)
    assert result.matched is True


def test_numeric_eq_met():
    requirement = _requirement(field="contract.duration_months", operator="eq", value="12")
    profile = _profile(**{"contract.duration_months": _field(12)})
    result = match_numeric_requirement(requirement, profile)
    assert result.matched is True


def test_unknown_field_not_in_profile():
    requirement = _requirement(field="pricing.total_price")
    profile = _profile()  # empty -- field was never extracted
    result = match_numeric_requirement(requirement, profile)
    assert result.matched is False
    assert result.match_quality == "unknown"


def test_unknown_field_explicitly_missing():
    requirement = _requirement(field="pricing.total_price")
    profile = _profile(**{"pricing.total_price": ExtractedField(source_type="missing")})
    result = match_numeric_requirement(requirement, profile)
    assert result.match_quality == "unknown"


def test_mandatory_failure_is_visible_in_result():
    requirement = _requirement(operator="lte", value="100000", mandatory=True)
    profile = _profile(**{"pricing.total_price": _field(999999)})
    result = match_numeric_requirement(requirement, profile)
    assert result.mandatory is True
    assert result.matched is False


def test_requirement_value_stored_as_string_is_parsed_numerically_not_lexically():
    # Lexical ("9" <= "100000") would be False; numeric (9 <= 100000) is True.
    # Requirement.value is always a string coming out of SQLite -- this
    # proves the comparison casts it rather than comparing strings.
    requirement = _requirement(operator="lte", value="100000")
    profile = _profile(**{"pricing.total_price": _field(9)})
    result = match_numeric_requirement(requirement, profile)
    assert result.matched is True


def test_exists_operator():
    requirement = _requirement(field="security.overview", operator="exists", value="true")
    profile = _profile(**{"security.overview": _field("SOC 2 certified")})
    result = match_numeric_requirement(requirement, profile)
    assert result.matched is True


def test_textual_match_met(monkeypatch):
    vendor = Vendor(id="v1", vendor_name="Acme", raw_text="Support is available 24/7 via phone and email.")
    requirement = _requirement(
        id="req-2", requirement_type="textual", field="Must provide 24/7 support", operator=None, value=""
    )

    def fake_extract_structured(**kwargs):
        return LLMResult(
            ok=True,
            parsed=_TextualMatchBatch(
                results=[
                    _TextualMatchItem(
                        requirement_id="req-2",
                        status="met",
                        evidence="Support is available 24/7 via phone and email.",
                        explanation="Explicitly stated.",
                    )
                ]
            ),
        )

    monkeypatch.setattr(matching_service, "extract_structured", fake_extract_structured)

    results = match_textual_requirements(vendor, [requirement])
    assert len(results) == 1
    assert results[0].matched is True
    assert results[0].match_quality == "yes"
    assert results[0].evidence_snippet == "Support is available 24/7 via phone and email."


def test_textual_match_not_met_when_contradicted(monkeypatch):
    vendor = Vendor(id="v1", vendor_name="Acme", raw_text="Support available Monday-Friday, 9 AM-6 PM.")
    requirement = _requirement(
        id="req-2", requirement_type="textual", field="Must provide 24/7 support", operator=None, value=""
    )

    def fake_extract_structured(**kwargs):
        return LLMResult(
            ok=True,
            parsed=_TextualMatchBatch(
                results=[
                    _TextualMatchItem(
                        requirement_id="req-2",
                        status="not_met",
                        evidence="Support available Monday-Friday, 9 AM-6 PM.",
                        explanation="Limited hours contradict 24/7 requirement.",
                    )
                ]
            ),
        )

    monkeypatch.setattr(matching_service, "extract_structured", fake_extract_structured)

    results = match_textual_requirements(vendor, [requirement])
    assert results[0].matched is False
    assert results[0].match_quality == "no"


def test_textual_match_unverifiable_evidence_is_discarded(monkeypatch):
    vendor = Vendor(id="v1", vendor_name="Acme", raw_text="Support is available 24/7.")
    requirement = _requirement(
        id="req-2", requirement_type="textual", field="Must provide 24/7 support", operator=None, value=""
    )

    def fake_extract_structured(**kwargs):
        return LLMResult(
            ok=True,
            parsed=_TextualMatchBatch(
                results=[
                    _TextualMatchItem(
                        requirement_id="req-2",
                        status="met",
                        evidence="This exact sentence is not in the proposal.",
                        explanation="hallucinated",
                    )
                ]
            ),
        )

    monkeypatch.setattr(matching_service, "extract_structured", fake_extract_structured)

    results = match_textual_requirements(vendor, [requirement])
    assert results[0].evidence_snippet is None  # unverifiable quote dropped
    assert results[0].matched is True  # status itself is still honored


def test_textual_match_llm_failure_returns_unknown_not_a_crash(monkeypatch):
    vendor = Vendor(id="v1", vendor_name="Acme", raw_text="Some proposal text.")
    requirement = _requirement(
        id="req-2", requirement_type="textual", field="Must provide 24/7 support", operator=None, value=""
    )

    def fake_extract_structured(**kwargs):
        return LLMResult(ok=False, error="AI is not configured (GEMINI_API_KEY is missing).")

    monkeypatch.setattr(matching_service, "extract_structured", fake_extract_structured)

    results = match_textual_requirements(vendor, [requirement])
    assert results[0].match_quality == "unknown"
    assert results[0].matched is False
