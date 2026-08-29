"""Endpoint-level guards for POST /analyze that don't need a real AI call:
missing API key, no vendors, and no requirements. None of these should
ever create an AnalysisResult.
"""
from dataclasses import dataclass

import pymupdf
import pytest
from fastapi.testclient import TestClient

import app.api.analysis as analysis_module
import app.api.vendors as vendors_module


@dataclass
class _FakeSettings:
    ai_configured: bool = True


@pytest.fixture(autouse=True)
def _isolate_uploads(tmp_path, monkeypatch):
    """Keep files written during this test out of the real data/uploads dir."""
    monkeypatch.setattr(vendors_module, "UPLOAD_DIR", tmp_path)


def _make_pdf_bytes(text: str) -> bytes:
    doc = pymupdf.open()
    page = doc.new_page()
    page.insert_text((72, 72), text)
    data = doc.tobytes()
    doc.close()
    return data


def test_analyze_with_zero_requirements_returns_clear_error(client: TestClient, monkeypatch) -> None:
    # Pretend AI is configured so this test isolates the requirements guard
    # specifically -- it must trigger before any vendor/AI work happens.
    monkeypatch.setattr(analysis_module, "get_settings", lambda: _FakeSettings(ai_configured=True))

    pdf = _make_pdf_bytes("Zero-requirements guard test vendor proposal.")
    upload = client.post(
        "/vendors/upload",
        files=[("files", ("Guard_Test_Vendor.pdf", pdf, "application/pdf"))],
    )
    assert upload.json()["vendors"][0]["processing_status"] == "success"

    # No requirements have been defined in this test's requirement set.
    client.post("/requirements", json={"requirements": []})

    response = client.post("/analyze")
    assert response.status_code == 400
    assert "requirements must be defined" in response.json()["detail"].lower()

    # Must not have fabricated a decision.
    dashboard = client.get("/dashboard")
    assert dashboard.json() is None
