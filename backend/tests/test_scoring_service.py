"""Unit tests for deterministic scoring, disqualification, and ranking
(Phase 2). Pure Python -- no AI dependency anywhere in this file."""
from app.db.models import Vendor
from app.schemas.analysis import CATEGORY_WEIGHTS, RequirementResult
from app.schemas.risk import Risk
from app.schemas.vendor import ExtractedField, VendorProfile
from app.services.scoring_service import rank_vendors, score_all_vendors


def _vendor(vendor_id: str, name: str) -> Vendor:
    return Vendor(id=vendor_id, vendor_name=name)


def _field(value) -> ExtractedField:
    return ExtractedField(value=value, source_type="explicit", confidence=0.9, snippet="quoted text")


def test_category_weights_sum_to_one():
    assert round(sum(CATEGORY_WEIGHTS.values()), 5) == 1.0


def test_no_requirements_or_risks_yields_full_score():
    vendor = _vendor("v1", "Acme")
    profiles = {"v1": VendorProfile()}
    analyses = score_all_vendors([vendor], profiles, {"v1": []}, {"v1": []})

    analysis = analyses[0]
    # No price data at all -> price scores 0; every other category is
    # vacuously 100 (nothing was required of it).
    price = next(c for c in analysis.score_breakdown.categories if c.category == "price")
    technical = next(c for c in analysis.score_breakdown.categories if c.category == "technical_fit")
    assert price.score == 0.0
    assert technical.score == 100.0
    assert analysis.disqualified is False


def test_weighted_score_matches_category_weights():
    vendor = _vendor("v1", "Acme")
    profiles = {"v1": VendorProfile()}
    analyses = score_all_vendors([vendor], profiles, {"v1": []}, {"v1": []})
    analysis = analyses[0]

    expected = sum(c.score * c.weight for c in analysis.score_breakdown.categories)
    assert analysis.score_breakdown.overall_score == round(expected, 1)


def test_price_is_relative_between_vendors():
    cheap = _vendor("v1", "Cheap Co")
    expensive = _vendor("v2", "Expensive Co")
    profiles = {
        "v1": VendorProfile(fields={"pricing.total_price": _field(50_000)}),
        "v2": VendorProfile(fields={"pricing.total_price": _field(100_000)}),
    }
    analyses = score_all_vendors(
        [cheap, expensive], profiles, {"v1": [], "v2": []}, {"v1": [], "v2": []}
    )

    cheap_price = next(
        c.score for a in analyses if a.vendor_id == "v1" for c in a.score_breakdown.categories if c.category == "price"
    )
    expensive_price = next(
        c.score for a in analyses if a.vendor_id == "v2" for c in a.score_breakdown.categories if c.category == "price"
    )
    assert cheap_price == 100.0
    assert expensive_price == 50.0


def test_mandatory_requirement_failure_disqualifies_regardless_of_score():
    vendor = _vendor("v1", "Acme")
    profiles = {"v1": VendorProfile(fields={"pricing.total_price": _field(1)})}  # cheapest possible -> high score
    requirement_results = [
        RequirementResult(
            requirement_id="req-1",
            field="support.sla_uptime_percent",
            mandatory=True,
            matched=False,
            match_quality="no",
            vendor_value=95.0,
            evidence_snippet=None,
        )
    ]
    analyses = score_all_vendors(
        [vendor], profiles, {"v1": requirement_results}, {"v1": []}
    )
    analysis = analyses[0]

    assert analysis.disqualified is True
    assert len(analysis.disqualification_reasons) == 1
    assert "support.sla_uptime_percent" in analysis.disqualification_reasons[0]


def test_optional_requirement_failure_does_not_disqualify():
    vendor = _vendor("v1", "Acme")
    profiles = {"v1": VendorProfile()}
    requirement_results = [
        RequirementResult(
            requirement_id="req-1",
            field="support.sla_uptime_percent",
            mandatory=False,
            matched=False,
            match_quality="no",
            vendor_value=None,
            evidence_snippet=None,
        )
    ]
    analyses = score_all_vendors([vendor], profiles, {"v1": requirement_results}, {"v1": []})
    assert analyses[0].disqualified is False


def test_risk_penalty_reduces_overall_score():
    vendor = _vendor("v1", "Acme")
    profiles = {"v1": VendorProfile()}

    no_risk = score_all_vendors([vendor], profiles, {"v1": []}, {"v1": []})[0]

    risky = [
        Risk(vendor_id="v1", category="financial", severity="high", description="x", source="rule-based"),
        Risk(vendor_id="v1", category="operational", severity="medium", description="y", source="rule-based"),
    ]
    with_risk = score_all_vendors([vendor], profiles, {"v1": []}, {"v1": risky})[0]

    assert with_risk.score_breakdown.overall_score < no_risk.score_breakdown.overall_score
    assert no_risk.score_breakdown.overall_score - with_risk.score_breakdown.overall_score == 7.0  # 5 + 2


def test_risk_penalty_is_capped_and_never_goes_negative():
    vendor = _vendor("v1", "Acme")
    profiles = {"v1": VendorProfile()}
    many_high_risks = [
        Risk(vendor_id="v1", category="financial", severity="high", description=f"risk {i}", source="rule-based")
        for i in range(20)
    ]
    analysis = score_all_vendors([vendor], profiles, {"v1": []}, {"v1": many_high_risks})[0]
    assert analysis.score_breakdown.overall_score >= 0.0


def test_ranking_orders_by_score_descending():
    low = _vendor("v-low", "Low Co")
    high = _vendor("v-high", "High Co")
    profiles = {
        "v-low": VendorProfile(fields={"pricing.total_price": _field(1_000_000)}),
        "v-high": VendorProfile(fields={"pricing.total_price": _field(1)}),
    }
    analyses = score_all_vendors(
        [low, high], profiles, {"v-low": [], "v-high": []}, {"v-low": [], "v-high": []}
    )
    ranking = rank_vendors(analyses)
    assert ranking[0] == "v-high"
    assert ranking[-1] == "v-low"


def test_ranking_is_deterministic_across_repeated_runs():
    vendors = [_vendor("v1", "A"), _vendor("v2", "B"), _vendor("v3", "C")]
    profiles = {
        "v1": VendorProfile(fields={"pricing.total_price": _field(50_000)}),
        "v2": VendorProfile(fields={"pricing.total_price": _field(20_000)}),
        "v3": VendorProfile(fields={"pricing.total_price": _field(80_000)}),
    }
    empty = {v.id: [] for v in vendors}

    ranking_1 = rank_vendors(score_all_vendors(vendors, profiles, empty, empty))
    ranking_2 = rank_vendors(score_all_vendors(vendors, profiles, empty, empty))
    assert ranking_1 == ranking_2 == ["v2", "v1", "v3"]
