"""Transparent suitability scoring for traditional varieties."""

from sqlalchemy.orm import Session

from app.models import Region, SeedVariety
from app.schemas import (
    RecommendationItem,
    RecommendationRequest,
    RecommendationResponse,
    ScoreBreakdown,
)
from app.serializers import region_out, seed_detail
from app.services import climate_service, evidence_service, soil_service

TOLERANCE_POINTS = {"high": 40.0, "moderate": 28.0, "low": 10.0, "unknown": 0.0}
MAX_TOTAL = 100.0


def score_band(score: float) -> str:
    if score >= 75:
        return "Strong match"
    if score >= 60:
        return "Good match"
    if score >= 45:
        return "Partial match"
    return "Weak match"


def _zone_points(seed: SeedVariety, region: Region) -> tuple[float, str]:
    if seed.agro_climatic_zone and seed.agro_climatic_zone == region.agro_climatic_zone:
        return 15.0, (
            f"Variety is documented in the same agro-climatic zone "
            f"({region.agro_climatic_zone})."
        )
    if seed.state and region.state and seed.state.lower() == region.state.lower():
        return 11.0, "Variety is documented in the same state, in a different zone."
    return 5.0, "Variety is documented outside this agro-climatic zone."


def evaluate_seed(
    seed: SeedVariety,
    region: Region,
    stress: str,
    soil_type: str | None,
) -> RecommendationItem:
    tolerance = seed.tolerance(stress)
    stress_points = TOLERANCE_POINTS.get(tolerance, 0.0)
    reasons = [
        f"{stress}: {tolerance} tolerance recorded"
        if tolerance != "unknown"
        else f"{stress}: tolerance not recorded, so no climate credit is given."
    ]

    soil_points, soil_reason = soil_service.soil_fit(
        seed.soil_type_list, soil_type or region.soil_type
    )
    reasons.append(soil_reason)

    zone_points, zone_reason = _zone_points(seed, region)
    reasons.append(zone_reason)

    rainfall_points, rainfall_note = climate_service.rainfall_fit(seed.crop, region)
    reasons.append(
        rainfall_note
        or f"Region rainfall falls within the typical band for {seed.crop}."
    )

    evidence_points = evidence_service.evidence_score(seed)
    reasons.append(
        f"Evidence: {seed.evidence_type or 'unrecorded'} source, "
        f"confidence {seed.evidence_confidence or 0}/100."
    )

    breakdown = ScoreBreakdown(
        stress=stress_points,
        soil=soil_points,
        zone=zone_points,
        rainfall=rainfall_points,
        evidence=evidence_points,
        total=round(
            stress_points + soil_points + zone_points + rainfall_points + evidence_points,
            1,
        ),
        max_total=MAX_TOTAL,
    )

    return RecommendationItem(
        seed=seed_detail(seed, evidence_service.build_evidence(seed)),
        score=breakdown.total,
        band=score_band(breakdown.total),
        breakdown=breakdown,
        reasons=reasons,
        gaps=evidence_service.trait_gaps(seed, stress),
        evidence=evidence_service.build_evidence(seed),
    )


def recommend(db: Session, request: RecommendationRequest) -> RecommendationResponse:
    region = climate_service.find_region(db, request.state, request.district)
    notes = [
        "Scores compare documented variety traits with district-level climate "
        "normals and soil survey data. They are a screening aid, not a field "
        "trial result.",
        "A missing trait is treated as zero credit rather than a positive "
        "signal, so varieties with thin records rank lower.",
    ]

    if region is None:
        return RecommendationResponse(
            request=request,
            region=None,
            results=[],
            notes=["No climate and soil profile is available for this location."],
        )

    stress = (request.stress or region.primary_stress or "Drought").title()
    if stress not in climate_service.STRESSES:
        stress = region.primary_stress or "Drought"

    variation = climate_service.variability_note(region)
    if variation:
        notes.append(variation)

    if request.district and region.district.lower() != request.district.strip().lower():
        notes.append(
            f"Requested district '{request.district}' was not found; "
            f"the profile for {region.district} was used instead."
        )

    query = db.query(SeedVariety)
    if request.crop and request.crop.lower() != "all":
        query = query.filter(SeedVariety.crop.ilike(request.crop))

    candidates = query.all()
    if not candidates:
        return RecommendationResponse(
            request=request,
            region=region_out(region),
            results=[],
            notes=notes + [f"No variety records exist for crop '{request.crop}'."],
        )

    scored = [
        evaluate_seed(seed, region, stress, request.soil_type) for seed in candidates
    ]
    scored.sort(key=lambda item: (-item.score, -item.evidence.confidence, item.seed.name))

    qualifying = [item for item in scored if item.score >= 45]
    results = (qualifying or scored)[: request.limit]

    if not qualifying:
        notes.append(
            "No variety reached the partial-match threshold; the closest records "
            "are shown with their gaps stated explicitly."
        )

    return RecommendationResponse(
        request=request,
        region=region_out(region),
        results=results,
        notes=notes,
    )
