"""Unit tests for risk detection (Phase 2).

Rule-based detection is pure Python and tested with zero AI dependency.
The AI-detected branch's LLM call is mocked to verify evidence validation.
"""
from app.db.models import Vendor
from app.schemas.analysis import RequirementResult
from app.schemas.vendor import ExtractedField, VendorProfile
from app.services import risk_service
from app.services.llm_client import LLMResult
from app.services.risk_service import _AIRiskBatch, _AIRiskItem, detect_ai_risks, detect_rule_based_risks


def _field(value, source_type="explicit") -> ExtractedField:
    return ExtractedField(value=value, source_type=source_type, confidence=0.9, snippet="quoted")


def test_missing_pricing_flagged():
    vendor = Vendor(id="v1", vendor_name="Acme")
    profile = VendorProfile()  # no pricing.total_price at all
    risks = detect_rule_based_risks(vendor, profile, [])
    assert any("total price" in r.description.lower() for r in risks)
    assert all(r.source == "rule-based" for r in risks)


def test_missing_sla_flagged():
    vendor = Vendor(id="v1", vendor_name="Acme")
    profile = VendorProfile(fields={"pricing.total_price": _field(50000)})
    risks = detect_rule_based_risks(vendor, profile, [])
    assert any("sla" in r.description.lower() or "uptime" in r.description.lower() for r in risks)


def test_weak_sla_flagged():
    vendor = Vendor(id="v1", vendor_name="Acme")
    profile = VendorProfile(fields={"support.sla_uptime_percent": _field(95.0)})
    risks = detect_rule_based_risks(vendor, profile, [])
    assert any("below" in r.description.lower() for r in risks)


def test_strong_sla_not_flagged_as_weak():
    vendor = Vendor(id="v1", vendor_name="Acme")
    profile = VendorProfile(fields={"support.sla_uptime_percent": _field(99.99)})
    risks = detect_rule_based_risks(vendor, profile, [])
    assert not any("below" in r.description.lower() for r in risks)


def test_long_commitment_flagged():
    vendor = Vendor(id="v1", vendor_name="Acme")
    profile = VendorProfile(fields={"contract.duration_months": _field(48)})
    risks = detect_rule_based_risks(vendor, profile, [])
    assert any("long contract commitment" in r.description.lower() for r in risks)


def test_exclusion_condition_flagged():
    vendor = Vendor(id="v1", vendor_name="Acme")
    profile = VendorProfile(conditions=["Exclusion: on-site installation not included"])
    risks = detect_rule_based_risks(vendor, profile, [])
    assert any("on-site installation" in r.description for r in risks)


def test_mandatory_requirement_failure_produces_risk():
    vendor = Vendor(id="v1", vendor_name="Acme")
    profile = VendorProfile()
    requirement_results = [
        RequirementResult(
            requirement_id="r1",
            field="support.sla_uptime_percent",
            mandatory=True,
            matched=False,
            match_quality="no",
            vendor_value=90.0,
            evidence_snippet=None,
        )
    ]
    risks = detect_rule_based_risks(vendor, profile, requirement_results)
    assert any("mandatory requirement not met" in r.description.lower() for r in risks)
    assert any(r.severity == "high" for r in risks)


def test_ai_risk_with_verifiable_evidence_is_kept(monkeypatch):
    vendor = Vendor(id="v1", vendor_name="Acme", raw_text="This proposal auto-renews annually unless cancelled.")

    def fake_extract_structured(**kwargs):
        return LLMResult(
            ok=True,
            parsed=_AIRiskBatch(
                risks=[
                    _AIRiskItem(
                        category="contractual",
                        severity="medium",
                        description="Auto-renewal clause detected.",
                        evidence="This proposal auto-renews annually unless cancelled.",
                    )
                ]
            ),
        )

    monkeypatch.setattr(risk_service, "extract_structured", fake_extract_structured)

    risks = detect_ai_risks(vendor)
    assert len(risks) == 1
    assert risks[0].source == "ai-detected"


def test_ai_risk_with_unverifiable_evidence_is_discarded(monkeypatch):
    vendor = Vendor(id="v1", vendor_name="Acme", raw_text="A short, unrelated proposal.")

    def fake_extract_structured(**kwargs):
        return LLMResult(
            ok=True,
            parsed=_AIRiskBatch(
                risks=[
                    _AIRiskItem(
                        category="contractual",
                        severity="high",
                        description="Hallucinated risk not actually in the text.",
                        evidence="This exact sentence does not appear anywhere in the proposal.",
                    )
                ]
            ),
        )

    monkeypatch.setattr(risk_service, "extract_structured", fake_extract_structured)

    risks = detect_ai_risks(vendor)
    assert risks == []


def test_ai_risk_detection_failure_returns_empty_not_a_crash(monkeypatch):
    vendor = Vendor(id="v1", vendor_name="Acme", raw_text="Some proposal text.")

    def fake_extract_structured(**kwargs):
        return LLMResult(ok=False, error="AI is not configured (GEMINI_API_KEY is missing).")

    monkeypatch.setattr(risk_service, "extract_structured", fake_extract_structured)

    assert detect_ai_risks(vendor) == []
