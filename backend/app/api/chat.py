"""Grounded 'Ask Procurement AI' chat endpoint. Implemented in Phase 5."""
from fastapi import APIRouter, HTTPException

from app.schemas.chat import ChatRequest

router = APIRouter(tags=["chat"])


@router.post("/ask")
def ask(payload: ChatRequest) -> None:
    raise HTTPException(
        status_code=501,
        detail="Ask Procurement AI lands in Phase 5.",
    )
