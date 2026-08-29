"""Deterministic vendor scoring, disqualification, and ranking.

Pure Python -- no LLM call anywhere in this module. Uses the existing
CATEGORY_WEIGHTS / ScoreBreakdown / VendorAnalysis schemas exactly as
defined in app.schemas.analysis.
"""
from __future__ import annotations

from app.db.models import Vendor
from app.schemas.analysis import CATEGORY_WEIGHTS, CategoryScore, RequirementResult, ScoreBreakdown, VendorAnalysis
from app.schemas.risk import Risk
from app.schemas.vendor import VendorProfile

# Ordinal quality-to-score lookup for requirement-driven categories.
# "no" (confirmed unmet) scores below "unknown" (no information) --
# a confirmed failure is worse than an unverifiable claim.
_QUALITY_SCORE = {"yes": 100.0, "partial": 55.0, "unknown": 35.0, "no": 10.0}

_REQUIREMENT_DRIVEN_CATEGORIES = ("technical_fit", "sla", "implementation", "support", "contract_terms")

# Deterministic point deduction applied to the overall score after the
# weighted category sum, based on detected risk severity. Capped so a long
# tail of low-severity risks can't outweigh what mandatory-requirement
# disqualification already handles.
_SEVERITY_PENALTY = {"high": 5.0, "medium": 2.0, "low": 0.5}
MAX_RISK_PENALTY = 20.0


def _risk_penalty(risks: list[Risk]) -> float:
    return min(sum(_SEVERITY_PENALTY.get(r.severity, 0.0) for r in risks), MAX_RISK_PENALTY)


def _category_for_requirement_field(field: str) -> str:
    """Routes a requirement's field to one of the fixed scoring categories.
    Security-related and free-text (textual) requirements fall back to
    technical_fit, the closest fit among the fixed six categories."""
    f = field.lower()
    if f.startswith("contract."):
        return "contract_terms"
    if f.startswith("implementation."):
        return "implementation"
    if "sla" in f:
        return "sla"
    if f.startswith("support."):
        return "support"
    return "technical_fit"


def _requirement_category_scores(requirement_results: list[RequirementResult]) -> dict[str, float]:
    buckets: dict[str, list[float]] = {cat: [] for cat in _REQUIREMENT_DRIVEN_CATEGORIES}
    for result in requirement_results:
        category = _category_for_requirement_field(result.field)
        buckets[category].append(_QUALITY_SCORE[result.match_quality])

    # No requirements landed in a category -> nothing was required of it,
    # so it isn't penalized (vacuous 100), not silently scored 0.
    return {cat: (sum(scores) / len(scores) if scores else 100.0) for cat, scores in buckets.items()}


def _price_scores(vendors: list[Vendor], profiles: dict[str, VendorProfile]) -> dict[str, float]:
    prices: dict[str, float] = {}
    for vendor in vendors:
        field = profiles[vendor.id].fields.get("pricing.total_price")
        if field is None or field.source_type == "missing" or field.value is None:
            continue
        try:
            price = float(field.value)  # type: ignore[arg-type]
        except (TypeError, ValueError):
            continue
        if price > 0:
            prices[vendor.id] = price

    if not prices:
        return {vendor.id: 0.0 for vendor in vendors}

    min_price = min(prices.values())
    return {
        vendor.id: round(min(100.0, min_price / prices[vendor.id] * 100), 1) if vendor.id in prices else 0.0
        for vendor in vendors
    }


def score_all_vendors(
    vendors: list[Vendor],
    profiles: dict[str, VendorProfile],
    requirement_results_by_vendor: dict[str, list[RequirementResult]],
    risks_by_vendor: dict[str, list[Risk]],
) -> list[VendorAnalysis]:
    """Scores every vendor. Price is comparative across the whole batch, so
    this must run over all vendors at once rather than one at a time."""
    price_scores = _price_scores(vendors, profiles)

    analyses: list[VendorAnalysis] = []
    for vendor in vendors:
        requirement_results = requirement_results_by_vendor.get(vendor.id, [])
        category_scores = _requirement_category_scores(requirement_results)
        category_scores["price"] = price_scores[vendor.id]

        categories = [
            CategoryScore(category=name, score=category_scores[name], weight=weight)
            for name, weight in CATEGORY_WEIGHTS.items()
        ]
        weighted_sum = sum(c.score * c.weight for c in categories)
        penalty = _risk_penalty(risks_by_vendor.get(vendor.id, []))
        overall_score = round(max(0.0, weighted_sum - penalty), 1)

        disqualification_reasons = [
            f"Mandatory requirement not met: {r.field}"
            for r in requirement_results
            if r.mandatory and not r.matched
        ]

        analyses.append(
            VendorAnalysis(
                vendor_id=vendor.id,
                vendor_name=vendor.vendor_name,
                score_breakdown=ScoreBreakdown(categories=categories, overall_score=overall_score),
                disqualified=len(disqualification_reasons) > 0,
                disqualification_reasons=disqualification_reasons,
                requirement_results=requirement_results,
                risks=risks_by_vendor.get(vendor.id, []),
                missing_fields=profiles[vendor.id].missing_fields,
            )
        )

    return analyses


def rank_vendors(analyses: list[VendorAnalysis]) -> list[str]:
    """Reproducible ranking: highest score first; ties broken by vendor_id
    so the order is stable across runs on identical input."""
    ordered = sorted(analyses, key=lambda a: (-a.score_breakdown.overall_score, a.vendor_id))
    return [a.vendor_id for a in ordered]
