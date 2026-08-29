"""Tests for PDF upload, validation, and text extraction (Phase 1).

All test PDFs are generated in-memory with PyMuPDF -- the suite never
depends on external fixture files.
"""
import pymupdf
import pytest
from fastapi.testclient import TestClient

from app.api import vendors as vendors_module
from app.db.database import SessionLocal
from app.db.models import Vendor


def make_pdf_bytes(pages_text: list[str]) -> bytes:
    """Build a minimal real PDF in memory, one page per given text."""
    doc = pymupdf.open()
    for text in pages_text:
        page = doc.new_page()
        if text:
            page.insert_text((72, 72), text)
    data = doc.tobytes()
    doc.close()
    return data


@pytest.fixture(autouse=True)
def _isolate_uploads(tmp_path, monkeypatch):
    """Keep files written during tests out of the real data/uploads dir."""
    monkeypatch.setattr(vendors_module, "UPLOAD_DIR", tmp_path)


def _upload(client: TestClient, files: list[tuple[str, bytes]]):
    return client.post(
        "/vendors/upload",
        files=[("files", (name, content, "application/pdf")) for name, content in files],
    )


def test_upload_single_valid_pdf(client: TestClient) -> None:
    pdf = make_pdf_bytes(["Vendor A Proposal. Total price: $50,000. SLA: 99.9% uptime."])
    response = _upload(client, [("Vendor_A.pdf", pdf)])

    assert response.status_code == 200
    result = response.json()["vendors"][0]
    assert result["processing_status"] == "success"
    assert result["page_count"] == 1
    assert result["word_count"] > 0
    assert result["vendor_id"] is not None


def test_upload_multiple_valid_pdfs(client: TestClient) -> None:
    pdf_a = make_pdf_bytes(["Vendor B proposal text with enough content to extract."])
    pdf_b = make_pdf_bytes(["Vendor C proposal text with enough content to extract."])
    response = _upload(client, [("Vendor_B.pdf", pdf_a), ("Vendor_C.pdf", pdf_b)])

    assert response.status_code == 200
    results = response.json()["vendors"]
    assert len(results) == 2
    assert all(v["processing_status"] == "success" for v in results)
    assert {v["vendor_id"] for v in results} .__len__() == 2  # distinct vendor ids


def test_upload_invalid_file_type_rejected(client: TestClient) -> None:
    response = _upload(client, [("notes.txt", b"just some plain text")])

    result = response.json()["vendors"][0]
    assert result["processing_status"] == "rejected"
    assert result["vendor_id"] is None


def test_upload_empty_file_rejected(client: TestClient) -> None:
    response = _upload(client, [("Empty_Vendor.pdf", b"")])

    result = response.json()["vendors"][0]
    assert result["processing_status"] == "rejected"
    assert "empty" in result["message"].lower()


def test_multi_page_pdf_preserves_page_count(client: TestClient) -> None:
    pdf = make_pdf_bytes([f"Page {i} content with real text to extract." for i in range(1, 6)])
    response = _upload(client, [("Multi_Page_Vendor.pdf", pdf)])

    result = response.json()["vendors"][0]
    assert result["processing_status"] == "success"
    assert result["page_count"] == 5


def test_pdf_with_no_extractable_text(client: TestClient) -> None:
    pdf = make_pdf_bytes(["", ""])  # blank pages, nothing inserted
    response = _upload(client, [("Scanned_Vendor.pdf", pdf)])

    result = response.json()["vendors"][0]
    assert result["processing_status"] == "no_extractable_text"
    assert result["vendor_id"] is not None  # still persisted, just flagged
    assert "scanned" in result["message"].lower() or "no text" in result["message"].lower()


def test_corrupted_pdf_marked_failed_or_no_text(client: TestClient) -> None:
    # Passes the magic-byte check but isn't a structurally valid PDF.
    garbage = b"%PDF-1.4\nthis is not a real pdf body"
    response = _upload(client, [("Corrupted_Vendor.pdf", garbage)])

    result = response.json()["vendors"][0]
    # PyMuPDF may reject it outright ("failed") or parse an empty document
    # ("no_extractable_text") depending on how malformed the bytes are --
    # either way it must not crash and must still be recorded.
    assert result["processing_status"] in ("failed", "no_extractable_text")
    assert result["vendor_id"] is not None


def test_one_invalid_among_valid_batch_does_not_block_others(client: TestClient) -> None:
    good_pdf = make_pdf_bytes(["A perfectly valid vendor proposal with real content."])
    response = _upload(
        client,
        [("Good_Vendor.pdf", good_pdf), ("bad.txt", b"not a pdf")],
    )

    statuses = {v["source_file"]: v["processing_status"] for v in response.json()["vendors"]}
    assert statuses["Good_Vendor.pdf"] == "success"
    assert statuses["bad.txt"] == "rejected"


def test_upload_persists_to_database(client: TestClient) -> None:
    pdf = make_pdf_bytes(["Persisted vendor content for DB check."])
    response = _upload(client, [("DB_Check_Vendor.pdf", pdf)])
    vendor_id = response.json()["vendors"][0]["vendor_id"]

    db = SessionLocal()
    try:
        stored = db.get(Vendor, vendor_id)
        assert stored is not None
        assert stored.processing_status == "success"
        assert stored.raw_text
        assert stored.pages and stored.pages[0]["page_number"] == 1
        assert stored.stored_filename.endswith(".pdf")
        assert stored.stored_filename != "DB_Check_Vendor.pdf"  # never trusts original name
    finally:
        db.close()


def test_upload_response_structure(client: TestClient) -> None:
    pdf = make_pdf_bytes(["Structure check vendor content."])
    response = _upload(client, [("Structure_Vendor.pdf", pdf)])

    result = response.json()["vendors"][0]
    for key in (
        "vendor_id",
        "source_file",
        "processing_status",
        "page_count",
        "character_count",
        "word_count",
    ):
        assert key in result


def test_get_vendors_returns_uploaded_proposals(client: TestClient) -> None:
    pdf = make_pdf_bytes(["List check vendor content."])
    _upload(client, [("List_Check_Vendor.pdf", pdf)])

    response = client.get("/vendors")
    assert response.status_code == 200
    vendors = response.json()
    assert any(v["source_file"] == "List_Check_Vendor.pdf" for v in vendors)
    # Internal, server-generated storage path must never be exposed.
    assert all("stored_filename" not in v for v in vendors)
