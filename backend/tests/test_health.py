from dataclasses import dataclass

from fastapi.testclient import TestClient

import app.api.analysis as analysis_module


def test_health_ok(client: TestClient) -> None:
    response = client.get("/health")
    assert response.status_code == 200
    body = response.json()
    assert body["status"] == "ok"
    assert "ai_configured" in body


def test_vendors_list_starts_empty(client: TestClient) -> None:
    response = client.get("/vendors")
    assert response.status_code == 200


@dataclass
class _FakeSettings:
    ai_configured: bool = False


def test_analyze_without_api_key_returns_clear_config_error(client: TestClient, monkeypatch) -> None:
    # Force the missing-key state explicitly rather than relying on the
    # ambient absence of GEMINI_API_KEY -- a real backend/.env may exist
    # on disk (e.g. a developer's local key), and Settings reads that file
    # directly regardless of the test process's environment.
    monkeypatch.setattr(analysis_module, "get_settings", lambda: _FakeSettings(ai_configured=False))

    response = client.post("/analyze")
    assert response.status_code == 503
    assert "GEMINI_API_KEY" in response.json()["detail"]
