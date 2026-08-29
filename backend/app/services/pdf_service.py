"""PDF ingestion: safe opening, page-by-page text extraction, and cleaning.

This module never raises -- any failure to open or parse a PDF is captured
in the returned PdfExtractionResult's status/error_message instead, so a
single bad file can never take down a batch upload.
"""
import re
from dataclasses import dataclass, field
from typing import Literal

import pymupdf

ProcessingStatus = Literal["success", "no_extractable_text", "failed"]

# Below this many extracted characters, we treat the PDF as having no
# meaningful text (e.g. a scanned/image-only proposal) rather than claiming
# a successful extraction of near-nothing.
MIN_EXTRACTABLE_CHARACTERS = 20


@dataclass
class PageText:
    page_number: int
    text: str


@dataclass
class PdfExtractionResult:
    status: ProcessingStatus
    page_count: int = 0
    pages: list[PageText] = field(default_factory=list)
    raw_text: str = ""
    character_count: int = 0
    word_count: int = 0
    error_message: str | None = None


def _clean_text(text: str) -> str:
    """Collapse redundant whitespace while keeping paragraph breaks intact."""
    text = re.sub(r"[ \t]+", " ", text)
    lines = [line.strip() for line in text.splitlines()]

    cleaned: list[str] = []
    previous_blank = True  # also strips leading blank lines
    for line in lines:
        if line:
            cleaned.append(line)
            previous_blank = False
        elif not previous_blank:
            cleaned.append("")
            previous_blank = True

    return "\n".join(cleaned).strip()


def extract_pdf(content: bytes) -> PdfExtractionResult:
    """Extract cleaned, page-level text from raw PDF bytes."""
    try:
        document = pymupdf.open(stream=content, filetype="pdf")
    except Exception as exc:
        return PdfExtractionResult(status="failed", error_message=f"Could not open PDF: {exc}")

    try:
        if document.is_encrypted and not document.authenticate(""):
            return PdfExtractionResult(
                status="failed",
                error_message="PDF is password-protected and could not be read.",
            )

        pages: list[PageText] = []
        for index, page in enumerate(document, start=1):
            pages.append(PageText(page_number=index, text=_clean_text(page.get_text("text"))))
    except Exception as exc:
        return PdfExtractionResult(status="failed", error_message=f"Failed to extract text: {exc}")
    finally:
        document.close()

    raw_text = "\n\n".join(p.text for p in pages if p.text)
    character_count = len(raw_text)
    word_count = len(raw_text.split())

    status: ProcessingStatus = (
        "success" if character_count >= MIN_EXTRACTABLE_CHARACTERS else "no_extractable_text"
    )

    return PdfExtractionResult(
        status=status,
        page_count=len(pages),
        pages=pages,
        raw_text=raw_text,
        character_count=character_count,
        word_count=word_count,
    )
