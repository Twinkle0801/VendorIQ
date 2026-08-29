"""Tests for Phase 6: analysis run history and current/superseded state.

AnalysisResult rows are never deleted -- GET /dashboard serves only the
current (superseded_at IS NULL) row, GET /analysis/history lists every row
(current and superseded alike), and GET /analysis/history/{id} returns one
specific run's full snapshot. Vendor-delete and requirements-save
invalidation now supersede the current row instead of deleting it.
"""
import uuid
from datetime import datetime, timezone

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine

from app.db.database import SessionLocal, init_db
from app.db.models import AnalysisResult, Vendor


def _fake_dashboard_result(
    vendor_ids: list[str], recommended_vendor_id: str | None = None, overall_score: float = 80.0
) -> dict:
    """A minimal, schema-valid DashboardResult JSON blob, standing in for a
    real POST /analyze snapshot (which requires a configured Gemini key),
    following the same pattern already established in
    test_vendor_delete.py / test_requirements.py."""
    recommended = recommended_vendor_id or (vendor_ids[0] if vendor_ids else None)
    vendors = [
        {
            "vendor_id": vid,
            "vendor_name": f"Vendor {vid}",
            "score_breakdown": {
                "categories": [{"category": "price", "score": overall_score, "weight": 0.25, "explanation": None}],
                "overall_score": overall_score,
            },
            "disqualified": False,
            "disqualification_reasons": [],
            "requirement_results": [],
            "risks": [],
            "missing_fields": [],
        }
        for vid in vendor_ids
    ]
    return {
        "vendors": vendors,
        "ranking": vendor_ids,
        "decision_summary": {
            "recommended_vendor_id": recommended,
            "recommended_vendor_name": f"Vendor {recommended}" if recommended else None,
            "overall_score": overall_score if recommended else None,
            "requirements_satisfied": "all",
            "main_strengths": [],
            "main_risks": [],
            "missing_information": [],
            "recommended_next_action": "proceed",
        },
        "generated_at": datetime.now(timezone.utc).isoformat(),
    }


def _insert_analysis_result(
    vendor_ids: list[str], superseded: bool = False, overall_score: float = 80.0
) -> str:
    db = SessionLocal()
    try:
        analysis_id = str(uuid.uuid4())
        db.add(
            AnalysisResult(
                id=analysis_id,
                result=_fake_dashboard_result(vendor_ids, overall_score=overall_score),
                superseded_at=datetime.now(timezone.utc) if superseded else None,
            )
        )
        db.commit()
        return analysis_id
    finally:
        db.close()


def _upload(client: TestClient, name: str, text: str = "Vendor proposal content.") -> dict:
    import pymupdf

    doc = pymupdf.open()
    page = doc.new_page()
    page.insert_text((72, 72), text)
    pdf = doc.tobytes()
    doc.close()
    response = client.post("/vendors/upload", files=[("files", (name, pdf, "application/pdf"))])
    return response.json()["vendors"][0]


@pytest.fixture(autouse=True)
def _clean_analysis_results():
    """The `client` fixture is session-scoped (shared DB across every test
    file), so rows from other tests would otherwise leak in. Start each
    test in this file with a clean analysis_results table."""
    db = SessionLocal()
    try:
        db.query(AnalysisResult).delete()
        db.commit()
    finally:
        db.close()


# --- History list / current-vs-historical basics --------------------------


def test_new_analysis_result_appears_in_history(client: TestClient):
    analysis_id = _insert_analysis_result(["v1"])

    history = client.get("/analysis/history").json()
    assert len(history) == 1
    assert history[0]["id"] == analysis_id
    assert history[0]["is_current"] is True
    assert history[0]["superseded_at"] is None


def test_dashboard_returns_the_current_run(client: TestClient):
    _insert_analysis_result(["v1"], superseded=True)
    current_id = _insert_analysis_result(["v2"], superseded=False)

    dashboard = client.get("/dashboard").json()
    assert dashboard is not None
    assert {v["vendor_id"] for v in dashboard["vendors"]} == {"v2"}

    history = client.get("/analysis/history").json()
    current_entries = [h for h in history if h["is_current"]]
    assert len(current_entries) == 1
    assert current_entries[0]["id"] == current_id


def test_superseded_run_remains_in_history_and_is_flagged(client: TestClient):
    old_id = _insert_analysis_result(["v1"], superseded=True)

    history = client.get("/analysis/history").json()
    entry = next(h for h in history if h["id"] == old_id)
    assert entry["is_current"] is False
    assert entry["superseded_at"] is not None


def test_multiple_historical_runs_coexist(client: TestClient):
    ids = [_insert_analysis_result([f"v{i}"], superseded=True) for i in range(3)]
    current_id = _insert_analysis_result(["v-current"], superseded=False)

    history = client.get("/analysis/history").json()
    assert len(history) == 4
    returned_ids = {h["id"] for h in history}
    assert returned_ids == set(ids) | {current_id}
    assert sum(1 for h in history if h["is_current"]) == 1


def test_history_entries_include_recommended_vendor_score_and_count(client: TestClient):
    analysis_id = _insert_analysis_result(["v1", "v2"], overall_score=91.5)

    entry = next(h for h in client.get("/analysis/history").json() if h["id"] == analysis_id)
    assert entry["recommended_vendor_name"] == "Vendor v1"
    assert entry["overall_score"] == 91.5
    assert entry["vendor_count"] == 2


# --- History detail ---------------------------------------------------------


def test_history_detail_returns_the_correct_full_snapshot(client: TestClient):
    analysis_id = _insert_analysis_result(["v1", "v2"], overall_score=77.0)

    detail = client.get(f"/analysis/history/{analysis_id}").json()
    assert {v["vendor_id"] for v in detail["vendors"]} == {"v1", "v2"}
    assert detail["decision_summary"]["overall_score"] == 77.0


def test_history_detail_for_unknown_id_returns_404(client: TestClient):
    response = client.get(f"/analysis/history/{uuid.uuid4()}")
    assert response.status_code == 404


# --- Requirements-save invalidation (supersede, not delete) ----------------


def test_requirements_save_supersedes_current_run_instead_of_deleting(client: TestClient, monkeypatch):
    current_id = _insert_analysis_result(["v1"])

    response = client.post(
        "/requirements",
        json={
            "requirements": [
                {
                    "requirement_type": "numeric",
                    "field": "pricing.total_price",
                    "operator": "lte",
                    "value": 1_000_000,
                    "weight": 5,
                    "mandatory": True,
                }
            ]
        },
    )
    assert response.status_code == 200

    # Dashboard reverts to "no current analysis" -- unchanged existing behavior.
    assert client.get("/dashboard").json() is None

    # But the old run is NOT gone -- it's still in history, now superseded.
    history = client.get("/analysis/history").json()
    entry = next(h for h in history if h["id"] == current_id)
    assert entry["is_current"] is False
    assert entry["superseded_at"] is not None


def test_requirements_save_with_no_current_run_is_a_no_op_for_history(client: TestClient):
    old_id = _insert_analysis_result(["v1"], superseded=True)

    response = client.post("/requirements", json={"requirements": []})
    assert response.status_code == 200

    history = client.get("/analysis/history").json()
    entry = next(h for h in history if h["id"] == old_id)
    # Already-historical rows are left exactly as they were -- not re-touched.
    assert entry["is_current"] is False


# --- Vendor-delete invalidation (supersede, not delete) ---------------------


@pytest.fixture(autouse=True)
def _isolate_uploads(tmp_path, monkeypatch):
    import app.api.vendors as vendors_module

    monkeypatch.setattr(vendors_module, "UPLOAD_DIR", tmp_path)


def test_deleting_referenced_vendor_supersedes_current_run(client: TestClient):
    uploaded = _upload(client, "Referenced_Vendor.pdf")
    vendor_id = uploaded["vendor_id"]
    current_id = _insert_analysis_result([vendor_id])

    response = client.delete(f"/vendors/{vendor_id}")
    assert response.status_code == 200

    assert client.get("/dashboard").json() is None

    history = client.get("/analysis/history").json()
    entry = next(h for h in history if h["id"] == current_id)
    assert entry["is_current"] is False
    assert entry["superseded_at"] is not None


def test_deleting_unreferenced_vendor_preserves_current_run(client: TestClient):
    kept_vendor = _upload(client, "Kept_Vendor.pdf")
    other_vendor = _upload(client, "Other_Vendor.pdf")
    current_id = _insert_analysis_result([kept_vendor["vendor_id"]])

    response = client.delete(f"/vendors/{other_vendor['vendor_id']}")
    assert response.status_code == 200

    dashboard = client.get("/dashboard").json()
    assert dashboard is not None
    assert {v["vendor_id"] for v in dashboard["vendors"]} == {kept_vendor["vendor_id"]}

    entry = next(h for h in client.get("/analysis/history").json() if h["id"] == current_id)
    assert entry["is_current"] is True


# --- Fresh /analyze becomes current, previous becomes superseded -----------


def test_supersede_current_analysis_marks_current_row_without_deleting(client: TestClient):
    """Exercises the real _supersede_current_analysis() helper that
    run_analysis() calls immediately before persisting a new run --
    avoids a live Gemini call (no test in this codebase mocks all four
    AI call sites end-to-end through the real endpoint; matching_service/
    risk_service/extraction_service/recommendation_service each already
    have their own direct, AI-mocked unit tests) while still testing the
    real supersede function, not a re-implementation of it."""
    from app.api.analysis import _supersede_current_analysis

    old_id = _insert_analysis_result(["v1"], superseded=False)
    assert client.get("/dashboard").json() is not None

    db = SessionLocal()
    try:
        _supersede_current_analysis(db)
        db.commit()
    finally:
        db.close()

    # No new row yet -- the old one is superseded, so there's now no current run.
    assert client.get("/dashboard").json() is None
    old_entry = next(h for h in client.get("/analysis/history").json() if h["id"] == old_id)
    assert old_entry["is_current"] is False
    assert old_entry["superseded_at"] is not None

    # Simulate the new row run_analysis() inserts right after superseding.
    new_id = _insert_analysis_result(["v2"], superseded=False)

    dashboard = client.get("/dashboard").json()
    assert dashboard is not None
    assert {v["vendor_id"] for v in dashboard["vendors"]} == {"v2"}

    history = client.get("/analysis/history").json()
    assert len(history) == 2
    assert next(h for h in history if h["id"] == new_id)["is_current"] is True
    assert next(h for h in history if h["id"] == old_id)["is_current"] is False


# --- Migration -------------------------------------------------------------


def test_migration_on_fresh_database(tmp_path):
    """init_db() against a brand-new database creates analysis_results with
    superseded_at already present (via create_all), and is idempotent."""
    fresh_engine = create_engine(f"sqlite:///{(tmp_path / 'fresh.db').as_posix()}")

    init_db(target_engine=fresh_engine)
    with fresh_engine.connect() as conn:
        columns = {row[1] for row in conn.exec_driver_sql("PRAGMA table_info(analysis_results)")}
    assert "superseded_at" in columns

    init_db(target_engine=fresh_engine)  # must not raise or duplicate anything
    with fresh_engine.connect() as conn:
        columns_again = {row[1] for row in conn.exec_driver_sql("PRAGMA table_info(analysis_results)")}
    assert columns_again == columns


def test_migration_on_existing_database_with_rows_preserves_data(tmp_path):
    """Simulates the real pre-Phase-6 database: an analysis_results table
    with existing rows and no superseded_at column. Confirms the migration
    adds the column, preserves every row, and backfills so only the most
    recent pre-existing row stays current."""
    db_path = tmp_path / "legacy.db"
    legacy_engine = create_engine(f"sqlite:///{db_path.as_posix()}")

    # Build the pre-Phase-6 schema by hand (no superseded_at column) and
    # insert rows exactly as the old, unmigrated code would have.
    with legacy_engine.connect() as conn:
        conn.exec_driver_sql(
            "CREATE TABLE analysis_results (id VARCHAR PRIMARY KEY, result JSON NOT NULL, created_at DATETIME)"
        )
        conn.exec_driver_sql(
            "INSERT INTO analysis_results (id, result, created_at) VALUES "
            "('older', '{}', '2026-01-01 00:00:00'), "
            "('newer', '{}', '2026-01-02 00:00:00')"
        )
        conn.commit()

    init_db(target_engine=legacy_engine)

    with legacy_engine.connect() as conn:
        columns = {row[1] for row in conn.exec_driver_sql("PRAGMA table_info(analysis_results)")}
        rows = {
            row[0]: row[1]
            for row in conn.exec_driver_sql("SELECT id, superseded_at FROM analysis_results")
        }

    assert "superseded_at" in columns
    assert set(rows.keys()) == {"older", "newer"}  # no data lost
    assert rows["newer"] is None  # most recent stays current
    assert rows["older"] is not None  # older row backfilled as superseded


# --- Regression: existing behavior unaffected -------------------------------


def test_existing_requirements_and_vendor_delete_dashboard_assertions_still_hold(client: TestClient):
    """A focused sanity check that the exact assertions the pre-Phase-6
    test suites rely on (dashboard becomes None after invalidation) still
    behave identically under the new supersede-based implementation --
    the full test_requirements.py / test_vendor_delete.py suites are run
    separately as part of the full regression pass."""
    _insert_analysis_result(["v1"])
    client.post("/requirements", json={"requirements": []})
    assert client.get("/dashboard").json() is None
