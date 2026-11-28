"""Grounded, retrieval-based assistant endpoint.

The assistant answers only from the curated variety and region records. It
reports what the dataset does not contain instead of inventing a variety.
"""

from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.database import get_db
from app.models import Region, SeedVariety
from app.schemas import AssistantRequest, AssistantResponse
from app.serializers import seed_summary
from app.services import climate_service

router = APIRouter(prefix="/api/assistant", tags=["assistant"])

STRESS_KEYWORDS = {
    "drought": "Drought",
    "rainfall deficit": "Drought",
    "dry": "Drought",
    "flood": "Flood",
    "waterlogging": "Flood",
    "submergence": "Flood",
    "salin": "Salinity",
    "salt": "Salinity",
    "coastal": "Salinity",
    "heat": "Heat",
    "temperature": "Heat",
    "hot": "Heat",
}


def _detect_stress(question: str) -> str | None:
    for keyword, stress in STRESS_KEYWORDS.items():
        if keyword in question:
            return stress
    return None


def _detect_state(question: str, db: Session) -> str | None:
    for (state,) in db.query(Region.state).distinct():
        if state.lower() in question:
            return state
    return None


def _detect_crop(question: str, db: Session) -> str | None:
    for (crop,) in db.query(SeedVariety.crop).distinct():
        if crop.lower() in question:
            return crop
    return None


def _seed_line(seed: SeedVariety, stress: str | None) -> str:
    trait = ""
    if stress:
        value = seed.tolerance(stress)
        trait = f"; {stress.lower()} tolerance: {value}"
    return f"{seed.name} ({seed.crop}, {seed.state}) — {seed.evidence_type}, confidence {seed.evidence_confidence}/100{trait}"


@router.post("", response_model=AssistantResponse)
def ask(request: AssistantRequest, db: Session = Depends(get_db)):
    question = request.question.strip().lower()
    state = request.state or _detect_state(question, db)
    crop = request.crop or _detect_crop(question, db)
    stress = _detect_stress(question)

    query = db.query(SeedVariety)
    filters = []
    if crop:
        filters.append(SeedVariety.crop.ilike(crop))
    if state:
        filters.append(SeedVariety.state.ilike(state))
    if stress:
        filters.append(getattr(SeedVariety, f"{stress.lower()}_tolerance") != "unknown")
    if filters:
        for condition in filters:
            query = query.filter(condition)

    seeds = query.order_by(SeedVariety.evidence_confidence.desc()).limit(6).all()
    sources = sorted({seed.evidence_source for seed in seeds if seed.evidence_source})
    follow_ups = []

    if seeds:
        stress_text = f" for {stress.lower()} stress" if stress else ""
        place_text = f" in {state}" if state else ""
        noun = "recorded variety matches" if len(seeds) == 1 else "recorded varieties match"
        answer = (
            f"{len(seeds)} {noun} your question"
            f"{place_text}{stress_text}. Ranked by evidence confidence: "
            + "; ".join(_seed_line(seed, stress) for seed in seeds)
            + ". Always confirm against the source document before planning a sowing."
        )
        follow_ups = [
            "Which of these varieties has the strongest evidence?",
            f"Which soils suit {seeds[0].name}?",
            "Which stress traits are least documented?",
        ]
    else:
        answer = (
            "No record in the curated dataset matches that combination of crop, "
            "state and climate stress yet. That absence is itself a data gap: it "
            "means the variety may exist without a documented record here, not "
            "that it does not exist. Try a different district, or browse the full "
            "variety list by crop."
        )
        follow_ups = [
            "Show varieties documented for drought tolerance.",
            "Which states have the thinnest evidence?",
            "List the salt-tolerant varieties.",
        ]

    if "evidence" in question or "confidence" in question:
        weakest = min(seeds, key=lambda seed: seed.evidence_confidence or 0) if seeds else None
        if weakest:
            answer += (
                f" Weakest record in this set: {weakest.name} "
                f"({weakest.evidence_confidence or 0}/100, "
                f"{weakest.evidence_type or 'no source type'})."
            )

    if "soil" in question:
        soils = sorted({soil for seed in seeds for soil in seed.soil_type_list})
        if soils:
            answer += f" Soils recorded for these varieties: {', '.join(soils)}."
        else:
            answer += " The matching records do not list compatible soils."

    if "region" in question or "district" in question:
        region = climate_service.find_region(db, state, None) if state else None
        if region:
            answer += (
                f" {region.district} ({region.state}) is profiled as "
                f"{region.agro_climatic_zone}, {region.annual_rainfall_mm} mm annual "
                f"rainfall, {region.soil_type}, primary stress {region.primary_stress}."
            )

    return AssistantResponse(
        answer=answer,
        sources=sources[:5],
        seeds=[seed_summary(seed) for seed in seeds],
        follow_ups=follow_ups,
    )
