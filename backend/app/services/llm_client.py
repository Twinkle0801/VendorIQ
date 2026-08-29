"""Thin wrapper around the Google Gemini SDK (google-genai). This is the
SINGLE module in the codebase that talks to the LLM provider -- every other
service calls extract_structured() and never instantiates a provider client
directly. It never lets a raw provider exception reach the API layer -- it
always returns a safe LLMResult instead.
"""
from __future__ import annotations

import logging
from dataclasses import dataclass
from typing import Generic, TypeVar

import httpx
from google import genai
from google.genai import errors as genai_errors
from pydantic import BaseModel

from app.config import get_settings

logger = logging.getLogger("vendoriq")

T = TypeVar("T", bound=BaseModel)

_client: genai.Client | None = None


def _get_client() -> genai.Client:
    global _client
    if _client is None:
        _client = genai.Client(api_key=get_settings().gemini_api_key)
    return _client


@dataclass
class LLMResult(Generic[T]):
    ok: bool
    parsed: T | None = None
    error: str | None = None


def extract_structured(*, system, user_content, output_model, max_tokens=4096) -> LLMResult:
    settings = get_settings()
    if not settings.ai_configured:
        return LLMResult(ok=False, error="AI is not configured (GEMINI_API_KEY is missing).")

    try:
        client = _get_client()
        interaction = client.interactions.create(
            model=settings.gemini_model,
            input=user_content,
            system_instruction=system,
            generation_config={"max_output_tokens": max_tokens},
            response_format={
                "type": "text",
                "mime_type": "application/json",
                "schema": output_model.model_json_schema(),
            },
        )

        if interaction.status != "completed" or not interaction.output_text:
            logger.warning(
                "Gemini interaction did not complete: status=%s errors=%s",
                interaction.status,
                interaction.errors,
            )
            return LLMResult(ok=False, error="AI response did not match the expected format.")

        try:
            parsed = output_model.model_validate_json(interaction.output_text)
        except Exception:
            logger.warning("Gemini output failed schema validation: %s", interaction.output_text[:500])
            return LLMResult(ok=False, error="AI response did not match the expected format.")

        return LLMResult(ok=True, parsed=parsed)

    except genai_errors.ClientError as exc:
        if exc.code in (401, 403):
            logger.error("Gemini authentication failed: %s", exc)
            return LLMResult(ok=False, error="AI provider authentication failed.")
        if exc.code == 429:
            logger.warning("Gemini rate limit reached: %s", exc)
            return LLMResult(ok=False, error="AI provider rate limit reached. Please try again shortly.")
        logger.error("Gemini rejected the request: %s", exc)
        return LLMResult(ok=False, error="AI request was rejected by the provider.")
    except genai_errors.ServerError as exc:
        logger.error("Gemini server error: %s", exc)
        return LLMResult(ok=False, error="AI provider is temporarily unavailable.")
    except genai_errors.APIError as exc:
        logger.error("Gemini API error: %s", exc)
        return LLMResult(ok=False, error="AI provider returned an error.")
    except httpx.HTTPError:
        logger.exception("Could not reach the Gemini API.")
        return LLMResult(ok=False, error="Could not reach the AI provider.")
    except Exception:
        logger.exception("Unexpected error calling Gemini")
        return LLMResult(ok=False, error="Could not reach the AI provider.")
