"""Recommendation selection and decision narrative.

Python selects the winner and computes every fact in the DecisionSummary.
The LLM (when available) is used only to phrase main_strengths/main_risks/
missing_information/recommended_next_action in natural language from those
already-computed facts -- it never sees raw vendor data and never picks a
winner. If the LLM call fails or AI isn't configured, a deterministic
templated narrative is used instead so /analyze never depends on the LLM
succeeding.
"""
from __future__ import annotations

from pydantic import BaseModel

from app.schemas.analysis import DecisionSummary, VendorAnalysis
from app.services.llm_client import extract_structured

NO_QUALIFIED_VENDOR_ACTION = (
    "No vendor satisfies all mandatory requirements. Review the requirements or request "
    "revised proposals before proceeding."
)

_SEVERITY_RANK = {"high": 3, "medium": 2, "low": 1}


def _select_recommended(analyses: list[VendorAnalysis]) -> VendorAnalysis | None:
    qualified = [a for a in analyses if not a.disqualified]
    if not qualified:
        return None
    return max(qualified, key=lambda a: (a.score_breakdown.overall_score, a.vendor_id))


def _requirements_satisfied_summary(vendor: VendorAnalysis) -> str:
    total = len(vendor.requirement_results)
    met = sum(1 for r in vendor.requirement_results if r.matched)
    mandatory_violations = sum(1 for r in vendor.requirement_results if r.mandatory and not r.matched)
    if total == 0:
        return "No requirements were defined for this analysis."
    return f"{met}/{total} requirements met, {mandatory_violations} mandatory violation(s)"


def _top_risks(vendor: VendorAnalysis, limit: int = 3) -> list[str]:
    ordered = sorted(vendor.risks, key=lambda r: _SEVERITY_RANK.get(r.severity, 0), reverse=True)
    return [r.description for r in ordered[:limit]]


def _fallback_strengths(vendor: VendorAnalysis) -> list[str]:
    strong = [c for c in vendor.score_breakdown.categories if c.score >= 80]
    strong.sort(key=lambda c: c.score, reverse=True)
    return [f"Strong {c.category.replace('_', ' ')} ({c.score:.0f}/100)" for c in strong[:3]]


class _DecisionNarrative(BaseModel):
    main_strengths: list[str]
    main_risks: list[str]
    missing_information: list[str]
    recommended_next_action: str


SYSTEM_PROMPT = """You write a brief, plain-language procurement decision summary from \
facts a Python program has already computed and verified. You do not have access to the \
original vendor proposals, and you must not introduce any fact, number, or claim that \
isn't given to you below -- only rephrase the given facts clearly and concisely.

main_strengths: 2-4 short phrases, one per fact given.
main_risks: 2-4 short phrases summarizing the given risks.
missing_information: short phrases listing the given missing fields, in plain language.
recommended_next_action: one or two sentences of practical next-step guidance, grounded \
only in the facts given (e.g. mandatory violations, missing critical information).
"""


def _phrase_narrative(
    recommended: VendorAnalysis, strengths: list[str], risks: list[str], missing: list[str]
) -> DecisionSummary:
    facts = (
        f"Recommended vendor: {recommended.vendor_name}\n"
        f"Overall score: {recommended.score_breakdown.overall_score}/100\n"
        f"Category scores: "
        + ", ".join(f"{c.category}={c.score:.0f}" for c in recommended.score_breakdown.categories)
        + "\n"
        f"Requirements: {_requirements_satisfied_summary(recommended)}\n"
        f"Strength facts: {strengths or 'none computed'}\n"
        f"Risk facts: {risks or 'none detected'}\n"
        f"Missing information fields: {missing or 'none'}\n"
    )

    result = extract_structured(
        system=SYSTEM_PROMPT,
        user_content=facts,
        output_model=_DecisionNarrative,
        max_tokens=1024,
    )

    if result.ok and result.parsed is not None:
        narrative = result.parsed
        return DecisionSummary(
            recommended_vendor_id=recommended.vendor_id,
            recommended_vendor_name=recommended.vendor_name,
            overall_score=recommended.score_breakdown.overall_score,
            requirements_satisfied=_requirements_satisfied_summary(recommended),
            main_strengths=narrative.main_strengths,
            main_risks=narrative.main_risks,
            missing_information=narrative.missing_information,
            recommended_next_action=narrative.recommended_next_action,
        )

    # LLM phrasing unavailable -- fall back to a deterministic, still-real
    # (never fabricated) templated narrative built from the same facts.
    return DecisionSummary(
        recommended_vendor_id=recommended.vendor_id,
        recommended_vendor_name=recommended.vendor_name,
        overall_score=recommended.score_breakdown.overall_score,
        requirements_satisfied=_requirements_satisfied_summary(recommended),
        main_strengths=strengths,
        main_risks=risks,
        missing_information=[f"{field} is missing" for field in missing],
        recommended_next_action="Review the full score breakdown and risk list before proceeding to contract negotiation.",
    )


def build_recommendation(analyses: list[VendorAnalysis]) -> DecisionSummary:
    """Selects the winner deterministically and builds the DecisionSummary.
    The LLM, when used, only phrases facts Python has already computed."""
    recommended = _select_recommended(analyses)

    if recommended is None:
        all_risks = [r.description for a in analyses for r in a.risks]
        return DecisionSummary(
            recommended_vendor_id=None,
            recommended_vendor_name=None,
            overall_score=None,
            requirements_satisfied="0 of "
            + str(len(analyses))
            + " vendors satisfy all mandatory requirements",
            main_strengths=[],
            main_risks=all_risks[:3],
            missing_information=[],
            recommended_next_action=NO_QUALIFIED_VENDOR_ACTION,
        )

    strengths = _fallback_strengths(recommended)
    risks = _top_risks(recommended)
    missing = recommended.missing_fields

    return _phrase_narrative(recommended, strengths, risks, missing)
