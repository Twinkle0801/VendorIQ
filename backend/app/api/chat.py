"""Grounded 'Ask Procurement AI' chat endpoint.

Answers a free-text question about the uploaded vendor proposals --
see app.services.chat_service for the grounding and citation
verification logic. Follows the same error-handling conventions as
POST /analyze: 503 when AI isn't configured, 400 when there's no
vendor data to ground an answer in.
"""
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from app.config import get_settings
from app.db.database import get_db
from app.db.models import Vendor
from app.schemas.chat import ChatRequest, ChatResponse
from app.services.chat_service import answer_question

router = APIRouter(tags=["chat"])


@router.post("/ask", response_model=ChatResponse)
def ask(payload: ChatRequest, db: Session = Depends(get_db)) -> ChatResponse:
    settings = get_settings()
    if not settings.ai_configured:
        raise HTTPException(
            status_code=503,
            detail="AI is not configured. Set GEMINI_API_KEY in backend/.env to enable Ask Procurement AI.",
        )

    vendors = db.query(Vendor).filter(Vendor.processing_status == "success").all()
    if not vendors:
        raise HTTPException(
            status_code=400,
            detail="No successfully processed vendor proposals to answer questions about. Upload at least one PDF first.",
        )

    outcome = answer_question(payload.question, vendors)
    if not outcome.ok or outcome.response is None:
        raise HTTPException(status_code=502, detail=outcome.error or "AI request failed.")

    return outcome.response
