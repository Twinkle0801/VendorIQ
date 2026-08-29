"""Tests for DELETE /vendors/{vendor_id}: DB cleanup, file cleanup, and
multi-vendor safety (deleting one vendor must never touch another's record,
file, or analysis data).
"""
import uuid
from datetime import datetime, timezone

import pymupdf
import pytest
from fastapi.testclient import TestClient

from app.api import vendors as vendors_module
from app.db.database import SessionLocal
from app.db.models import AnalysisResult, Vendor


def make_pdf_bytes(text: str) -> bytes:
    doc = pymupdf.open()
    page = doc.new_page()
    page.insert_text((72, 72), text)
    data = doc.tobytes()
    doc.close()
    return data


@pytest.fixture(autouse=True)
def _isolate_uploads(tmp_path, monkeypatch):
    """Keep files written during tests out of the real data/uploads dir."""
    monkeypatch.setattr(vendors_module, "UPLOAD_DIR", tmp_path)
    return tmp_path


@pytest.fixture(autouse=True)
def _clean_analysis_results():
    """The `client` fixture is session-scoped (shared DB across every test
    file), so an AnalysisResult inserted by one test would otherwise leak
    into the next and become the "latest" row GET /dashboard serves. Start
    each test in this file with none, so dashboard-invalidation assertions
    are deterministic."""
    db = SessionLocal()
    try:
        db.query(AnalysisResult).delete()
        db.commit()
    finally:
        db.close()


def _upload(client: TestClient, name: str, text: str = "Vendor proposal content.") -> dict:
    pdf = make_pdf_bytes(text)
    response = client.post(
        "/vendors/upload",
        files=[("files", (name, pdf, "application/pdf"))],
    )
    return response.json()["vendors"][0]


def _fake_dashboard_result(vendor_ids: list[str]) -> dict:
    """Builds a minimal, schema-valid DashboardResult JSON blob referencing
    the given vendor ids, standing in for a real POST /analyze snapshot
    (which requires a configured Gemini key) so AnalysisResult invalidation
    can be tested without a live AI call."""
    vendors = [
        {
            "vendor_id": vid,
            "vendor_name": f"Vendor {vid}",
            "score_breakdown": {
                "categories": [{"category": "price", "score": 80.0, "weight": 0.25, "explanation": None}],
                "overall_score": 80.0,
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
            "recommended_vendor_id": vendor_ids[0],
            "recommended_vendor_name": f"Vendor {vendor_ids[0]}",
            "overall_score": 80.0,
            "requirements_satisfied": "all",
            "main_strengths": [],
            "main_risks": [],
            "missing_information": [],
            "recommended_next_action": "proceed",
        },
        "generated_at": datetime.now(timezone.utc).isoformat(),
    }


def _insert_analysis_result(vendor_ids: list[str]) -> str:
    db = SessionLocal()
    try:
        analysis_id = str(uuid.uuid4())
        db.add(AnalysisResult(id=analysis_id, result=_fake_dashboard_result(vendor_ids)))
        db.commit()
        return analysis_id
    finally:
        db.close()


def test_delete_removes_vendor_record(client: TestClient) -> None:
    uploaded = _upload(client, "Delete_Me.pdf")
    vendor_id = uploaded["vendor_id"]

    response = client.delete(f"/vendors/{vendor_id}")
    assert response.status_code == 200
    assert response.json() == {"vendor_id": vendor_id, "deleted": True}

    db = SessionLocal()
    try:
        assert db.get(Vendor, vendor_id) is None
    finally:
        db.close()

    listing = client.get("/vendors").json()
    assert all(v["id"] != vendor_id for v in listing)


def test_delete_removes_uploaded_file_from_disk(client: TestClient, _isolate_uploads) -> None:
    uploaded = _upload(client, "File_Cleanup.pdf")
    vendor_id = uploaded["vendor_id"]

    db = SessionLocal()
    try:
        stored_filename = db.get(Vendor, vendor_id).stored_filename
    finally:
        db.close()
    stored_path = _isolate_uploads / stored_filename
    assert stored_path.exists()

    client.delete(f"/vendors/{vendor_id}")

    assert not stored_path.exists()


def test_delete_nonexistent_vendor_returns_404(client: TestClient) -> None:
    response = client.delete(f"/vendors/{uuid.uuid4()}")
    assert response.status_code == 404


def test_delete_one_vendor_does_not_affect_others(client: TestClient, _isolate_uploads) -> None:
    v1 = _upload(client, "Keep_A.pdf", "Vendor A content, unique.")
    v2 = _upload(client, "Delete_B.pdf", "Vendor B content, unique.")
    v3 = _upload(client, "Keep_C.pdf", "Vendor C content, unique.")

    db = SessionLocal()
    try:
        file_a = db.get(Vendor, v1["vendor_id"]).stored_filename
        file_c = db.get(Vendor, v3["vendor_id"]).stored_filename
    finally:
        db.close()
    assert (_isolate_uploads / file_a).exists()
    assert (_isolate_uploads / file_c).exists()

    response = client.delete(f"/vendors/{v2['vendor_id']}")
    assert response.status_code == 200

    listing = {v["id"]: v for v in client.get("/vendors").json()}
    assert v2["vendor_id"] not in listing
    assert v1["vendor_id"] in listing
    assert v3["vendor_id"] in listing
    # Untouched vendors keep their original extraction status/content.
    assert listing[v1["vendor_id"]]["processing_status"] == "success"
    assert listing[v3["vendor_id"]]["processing_status"] == "success"
    # Untouched vendors' files must still be on disk.
    assert (_isolate_uploads / file_a).exists()
    assert (_isolate_uploads / file_c).exists()


def test_delete_vendor_not_in_any_stale_analysis_leaves_dashboard_untouched(
    client: TestClient,
) -> None:
    kept = _upload(client, "Kept_Vendor.pdf")
    other = _upload(client, "Unrelated_Vendor.pdf")
    # A prior analysis snapshot that does NOT reference `other` at all.
    _insert_analysis_result([kept["vendor_id"]])

    response = client.delete(f"/vendors/{other['vendor_id']}")
    assert response.status_code == 200

    dashboard = client.get("/dashboard").json()
    assert dashboard is not None
    assert {v["vendor_id"] for v in dashboard["vendors"]} == {kept["vendor_id"]}


def test_delete_vendor_in_stale_analysis_invalidates_dashboard(client: TestClient) -> None:
    analyzed = _upload(client, "Analyzed_Vendor.pdf")
    _insert_analysis_result([analyzed["vendor_id"]])

    # Sanity check: the dashboard has data before deletion.
    assert client.get("/dashboard").json() is not None

    response = client.delete(f"/vendors/{analyzed['vendor_id']}")
    assert response.status_code == 200

    dashboard = client.get("/dashboard").json()
    assert dashboard is None


def test_delete_vendor_in_multi_vendor_snapshot_invalidates_whole_snapshot_only_for_that_case(
    client: TestClient,
) -> None:
    v1 = _upload(client, "Multi_A.pdf")
    v2 = _upload(client, "Multi_B.pdf")
    _insert_analysis_result([v1["vendor_id"], v2["vendor_id"]])

    response = client.delete(f"/vendors/{v1['vendor_id']}")
    assert response.status_code == 200

    # v2 is untouched as a DB row and still uploaded, but the snapshot that
    # mentioned the deleted v1 is invalidated -- v2 is not left dangling in
    # a half-updated dashboard that still shows the deleted vendor.
    dashboard = client.get("/dashboard").json()
    assert dashboard is None

    listing = {v["id"] for v in client.get("/vendors").json()}
    assert v2["vendor_id"] in listing
    assert v1["vendor_id"] not in listing


def test_delete_last_remaining_vendor(client: TestClient) -> None:
    # Clear out any vendors left by other tests in this session-scoped client.
    for v in client.get("/vendors").json():
        client.delete(f"/vendors/{v['id']}")
    assert client.get("/vendors").json() == []

    only = _upload(client, "Only_Vendor.pdf")
    response = client.delete(f"/vendors/{only['vendor_id']}")
    assert response.status_code == 200
    assert client.get("/vendors").json() == []


def test_delete_vendor_with_failed_extraction(client: TestClient) -> None:
    response = client.post(
        "/vendors/upload",
        files=[("files", ("Corrupted.pdf", b"%PDF-1.4\nnot a real pdf body", "application/pdf"))],
    )
    result = response.json()["vendors"][0]
    assert result["vendor_id"] is not None  # persisted despite failed/no-text extraction

    delete_response = client.delete(f"/vendors/{result['vendor_id']}")
    assert delete_response.status_code == 200

    listing = client.get("/vendors").json()
    assert all(v["id"] != result["vendor_id"] for v in listing)


def test_delete_multiple_vendors_one_by_one(client: TestClient) -> None:
    ids = [_upload(client, f"Sequential_{i}.pdf")["vendor_id"] for i in range(3)]

    for vendor_id in ids:
        response = client.delete(f"/vendors/{vendor_id}")
        assert response.status_code == 200

    listing = {v["id"] for v in client.get("/vendors").json()}
    assert not listing.intersection(ids)
