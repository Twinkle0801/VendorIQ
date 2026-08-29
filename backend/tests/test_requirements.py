"""Tests for POST /requirements (replace-all) and the AnalysisResult
invalidation that a requirement-set change triggers -- any persisted
decision was scored against the *previous* requirement set, so it must
not keep being served once that set changes.
"""
import uuid
from datetime import datetime, timezone

from fastapi.testclient import TestClient

from app.db.database import SessionLocal
from app.db.models import AnalysisResult


def _requirement_payload(**overrides):
    payload = {
        "requirement_type": "numeric",
        "field": "pricing.total_price",
        "operator": "lte",
        "value": 1_000_000,
        "weight": 5,
        "mandatory": True,
    }
    payload.update(overrides)
    return payload


def _fake_dashboard_result() -> dict:
    """A minimal, schema-valid DashboardResult JSON blob, standing in for a
    real POST /analyze snapshot (which requires a configured Gemini key) so
    invalidation can be tested without a live AI call."""
    return {
        "vendors": [],
        "ranking": [],
        "decision_summary": {
            "recommended_vendor_id": None,
            "recommended_vendor_name": None,
            "overall_score": None,
            "requirements_satisfied": "none",
            "main_strengths": [],
            "main_risks": [],
            "missing_information": [],
            "recommended_next_action": "n/a",
        },
        "generated_at": datetime.now(timezone.utc).isoformat(),
    }


def _insert_analysis_result() -> None:
    db = SessionLocal()
    try:
        db.add(AnalysisResult(id=str(uuid.uuid4()), result=_fake_dashboard_result()))
        db.commit()
    finally:
        db.close()


def test_replace_requirements_persists_the_submitted_set(client: TestClient) -> None:
    response = client.post(
        "/requirements",
        json={"requirements": [_requirement_payload(), _requirement_payload(field="support.sla_uptime_percent", operator="gte", value=99)]},
    )
    assert response.status_code == 200
    saved = response.json()
    assert len(saved) == 2
    assert all(r["id"] for r in saved)

    listing = client.get("/requirements").json()
    fields = {r["field"] for r in listing}
    assert fields == {"pricing.total_price", "support.sla_uptime_percent"}


def test_replace_requirements_fully_replaces_the_previous_set(client: TestClient) -> None:
    client.post("/requirements", json={"requirements": [_requirement_payload(field="a.one")]})
    client.post("/requirements", json={"requirements": [_requirement_payload(field="b.two")]})

    listing = client.get("/requirements").json()
    assert [r["field"] for r in listing] == ["b.two"]


def test_replace_requirements_with_empty_set_clears_all(client: TestClient) -> None:
    client.post("/requirements", json={"requirements": [_requirement_payload()]})
    response = client.post("/requirements", json={"requirements": []})
    assert response.status_code == 200
    assert response.json() == []
    assert client.get("/requirements").json() == []


def test_saving_requirements_invalidates_existing_analysis(client: TestClient) -> None:
    _insert_analysis_result()
    assert client.get("/dashboard").json() is not None

    response = client.post("/requirements", json={"requirements": [_requirement_payload()]})
    assert response.status_code == 200

    assert client.get("/dashboard").json() is None


def test_saving_requirements_with_no_prior_analysis_is_a_no_op_for_dashboard(client: TestClient) -> None:
    # No AnalysisResult exists -- saving requirements must not error just
    # because there's nothing to invalidate.
    db = SessionLocal()
    try:
        db.query(AnalysisResult).delete()
        db.commit()
    finally:
        db.close()

    response = client.post("/requirements", json={"requirements": [_requirement_payload()]})
    assert response.status_code == 200
    assert client.get("/dashboard").json() is None
