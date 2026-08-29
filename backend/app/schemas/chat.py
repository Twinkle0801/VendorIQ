"""Pydantic schemas for the grounded Ask Procurement AI chat interface."""
from pydantic import BaseModel


class ChatRequest(BaseModel):
    question: str


class ChatCitation(BaseModel):
    vendor_id: str
    vendor_name: str
    snippet: str


class ChatResponse(BaseModel):
    answer: str
    citations: list[ChatCitation] = []
    grounded: bool = True
