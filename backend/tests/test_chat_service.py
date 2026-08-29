"""Tests for grounded Ask Procurement AI chat (Phase 3).

Service-level tests mock the LLM call boundary directly -- no real
GEMINI_API_KEY is required, matching the existing convention in
test_matching_service.py / test_risk_service.py. Two endpoint-level
guard tests exercise the real POST /ask route for the AI-not-configured
and zero-vendors cases, following test_analysis_guards.py's pattern.
"""
from dataclasses import dataclass

from fastapi.testclient import TestClient

import app.api.chat as chat_module
from app.db.models import Vendor
from app.services import chat_service
from app.services.chat_service import _ChatAnswer, _ChatCitationItem, answer_question
from app.services.llm_client import LLMResult


def _vendor(vendor_id: str, name: str, raw_text: str) -> Vendor:
    return Vendor(id=vendor_id, vendor_name=name, raw_text=raw_text, processing_status="success")


def test_valid_grounded_answer_with_verified_citation(monkeypatch):
    vendor = _vendor("v1", "Acme", "Acme offers 24/7 support and a 12-month warranty.")

    def fake_extract_structured(**kwargs):
        return LLMResult(
            ok=True,
            parsed=_ChatAnswer(
                answer="Acme offers 24/7 support.",
                citations=[_ChatCitationItem(vendor_id="v1", snippet="24/7 support")],
            ),
        )

    monkeypatch.setattr(chat_service, "extract_structured", fake_extract_structured)

    outcome = answer_question("What support does Acme offer?", [vendor])
    assert outcome.ok is True
    assert outcome.response.answer == "Acme offers 24/7 support."
    assert len(outcome.response.citations) == 1
    assert outcome.response.citations[0].vendor_id == "v1"
    assert outcome.response.citations[0].vendor_name == "Acme"
    assert outcome.response.citations[0].snippet == "24/7 support"
    assert outcome.response.grounded is True


def test_unverifiable_citation_is_silently_discarded(monkeypatch):
    vendor = _vendor("v1", "Acme", "Acme offers standard business-hours support.")

    def fake_extract_structured(**kwargs):
        return LLMResult(
            ok=True,
            parsed=_ChatAnswer(
                answer="Acme offers 24/7 support.",
                citations=[_ChatCitationItem(vendor_id="v1", snippet="24/7 support")],
            ),
        )

    monkeypatch.setattr(chat_service, "extract_structured", fake_extract_structured)

    outcome = answer_question("What support does Acme offer?", [vendor])
    assert outcome.ok is True
    # The answer text itself is preserved -- only the unverifiable citation is dropped.
    assert outcome.response.answer == "Acme offers 24/7 support."
    assert outcome.response.citations == []


def test_correct_vendor_is_attached_to_each_citation(monkeypatch):
    vendor_a = _vendor("v1", "Acme", "Acme's SLA is 99.9% uptime.")
    vendor_b = _vendor("v2", "Beta", "Beta's SLA is 99.5% uptime.")

    def fake_extract_structured(**kwargs):
        return LLMResult(
            ok=True,
            parsed=_ChatAnswer(
                answer="Acme has a stronger SLA than Beta.",
                citations=[
                    _ChatCitationItem(vendor_id="v1", snippet="99.9% uptime"),
                    _ChatCitationItem(vendor_id="v2", snippet="99.5% uptime"),
                ],
            ),
        )

    monkeypatch.setattr(chat_service, "extract_structured", fake_extract_structured)

    outcome = answer_question("Which vendor has the stronger SLA?", [vendor_a, vendor_b])
    by_id = {c.vendor_id: c for c in outcome.response.citations}
    assert by_id["v1"].vendor_name == "Acme"
    assert by_id["v2"].vendor_name == "Beta"


def test_citation_for_unknown_vendor_id_is_discarded(monkeypatch):
    vendor = _vendor("v1", "Acme", "Acme's price is $500,000.")

    def fake_extract_structured(**kwargs):
        return LLMResult(
            ok=True,
            parsed=_ChatAnswer(
                answer="The price is $500,000.",
                citations=[_ChatCitationItem(vendor_id="not-a-real-vendor", snippet="$500,000")],
            ),
        )

    monkeypatch.setattr(chat_service, "extract_structured", fake_extract_structured)

    outcome = answer_question("What is the price?", [vendor])
    assert outcome.response.citations == []


def test_provider_failure_is_handled_cleanly_not_a_crash(monkeypatch):
    vendor = _vendor("v1", "Acme", "Acme proposal text.")

    def fake_extract_structured(**kwargs):
        return LLMResult(ok=False, error="AI provider authentication failed.")

    monkeypatch.setattr(chat_service, "extract_structured", fake_extract_structured)

    outcome = answer_question("Any question", [vendor])
    assert outcome.ok is False
    assert outcome.response is None
    assert outcome.error == "AI provider authentication failed."


# --- Endpoint-level guards ---------------------------------------------


@dataclass
class _FakeSettings:
    ai_configured: bool = True


def test_ask_without_ai_configured_returns_503(client: TestClient, monkeypatch):
    monkeypatch.setattr(chat_module, "get_settings", lambda: _FakeSettings(ai_configured=False))

    response = client.post("/ask", json={"question": "Which vendor should we choose?"})
    assert response.status_code == 503
    assert "GEMINI_API_KEY" in response.json()["detail"]


def test_ask_with_zero_vendors_returns_400(client: TestClient, monkeypatch):
    monkeypatch.setattr(chat_module, "get_settings", lambda: _FakeSettings(ai_configured=True))
    # Clear out any vendors left by other tests in this session-scoped client
    # (same pattern as test_vendor_delete.py::test_delete_last_remaining_vendor).
    for v in client.get("/vendors").json():
        client.delete(f"/vendors/{v['id']}")

    response = client.post("/ask", json={"question": "Which vendor should we choose?"})
    assert response.status_code == 400
    assert "vendor" in response.json()["detail"].lower()
