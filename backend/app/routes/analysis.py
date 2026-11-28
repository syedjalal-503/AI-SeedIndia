"""Dashboard statistics and data-gap analysis."""

from fastapi import APIRouter, Depends
from sqlalchemy import func
from sqlalchemy.orm import Session

from app.database import get_db
from app.models import Region, SeedVariety
from app.schemas import GapBucket, GapResponse, StatsResponse

router = APIRouter(prefix="/api", tags=["analysis"])

STRESSES = ("drought", "flood", "salinity", "heat")


def _unknown_share(seeds: list[SeedVariety], stress: str) -> float:
    if not seeds:
        return 0.0
    missing = sum(1 for seed in seeds if seed.tolerance(stress) == "unknown")
    return round(missing / len(seeds), 2)


def _average_confidence(seeds: list[SeedVariety]) -> int:
    if not seeds:
        return 0
    return round(sum(seed.evidence_confidence or 0 for seed in seeds) / len(seeds))


def _bucket(label: str, seeds: list[SeedVariety], stress: str | None = None) -> GapBucket:
    if stress:
        unknown = _unknown_share(seeds, stress)
    else:
        unknown = _unknown_share(seeds, "drought")
    return GapBucket(
        label=label,
        seeds=len(seeds),
        unknown_trait_share=unknown,
        average_confidence=_average_confidence(seeds),
    )


@router.get("/stats", response_model=StatsResponse)
def stats(db: Session = Depends(get_db)):
    seeds = db.query(SeedVariety).all()
    total_fields = len(seeds) * len(STRESSES)
    recorded = sum(
        1 for seed in seeds for stress in STRESSES if seed.tolerance(stress) != "unknown"
    )

    coverage = {}
    for stress in STRESSES:
        coverage[stress.title()] = sum(
            1 for seed in seeds if seed.tolerance(stress) != "unknown"
        )

    avg_conf = (
        round(sum(seed.evidence_confidence or 0 for seed in seeds) / len(seeds))
        if seeds
        else 0
    )

    return StatsResponse(
        seed_varieties=len(seeds),
        crops=db.query(func.count(func.distinct(SeedVariety.crop))).scalar() or 0,
        states=db.query(func.count(func.distinct(SeedVariety.state))).scalar() or 0,
        regions=db.query(func.count(Region.id)).scalar() or 0,
        documented_traits=recorded,
        verified_records=sum(1 for seed in seeds if (seed.evidence_confidence or 0) >= 75),
        average_evidence_confidence=avg_conf,
        stress_coverage=coverage,
    )


@router.get("/analysis/gaps", response_model=GapResponse)
def gaps(db: Session = Depends(get_db)):
    seeds = db.query(SeedVariety).all()
    if not seeds:
        return GapResponse(
            total_seeds=0,
            traits_unknown_share=0,
            low_evidence_share=0,
            by_crop=[],
            by_state=[],
            by_stress=[],
            actions=["No variety records have been loaded yet."],
        )

    crop_groups: dict[str, list[SeedVariety]] = {}
    state_groups: dict[str, list[SeedVariety]] = {}
    for seed in seeds:
        crop_groups.setdefault(seed.crop, []).append(seed)
        state_groups.setdefault(seed.state or "Unknown", []).append(seed)

    trait_slots = len(seeds) * len(STRESSES)
    unknown_traits = sum(
        1 for seed in seeds for stress in STRESSES if seed.tolerance(stress) == "unknown"
    )
    low_evidence = sum(1 for seed in seeds if (seed.evidence_confidence or 0) < 50)

    by_crop = [
        _bucket(crop, group)
        for crop, group in sorted(crop_groups.items(), key=lambda item: -len(item[1]))
    ]
    by_state = [
        _bucket(state, group)
        for state, group in sorted(state_groups.items(), key=lambda item: -len(item[1]))
    ]
    by_stress = [
        GapBucket(
            label=stress.title(),
            seeds=sum(1 for seed in seeds if seed.tolerance(stress) != "unknown"),
            unknown_trait_share=_unknown_share(seeds, stress),
            average_confidence=0,
        )
        for stress in STRESSES
    ]

    actions = []
    weakest = min(by_stress, key=lambda bucket: bucket.seeds)
    actions.append(
        f"{weakest.label} tolerance is the least documented stress trait "
        f"({weakest.seeds} of {len(seeds)} varieties)."
    )
    if low_evidence:
        actions.append(
            f"{low_evidence} of {len(seeds)} varieties have evidence confidence "
            "below 50 and need source verification."
        )
    worst_crop = min(by_crop, key=lambda bucket: bucket.average_confidence)
    actions.append(
        f"{worst_crop.label} has the thinnest evidence base "
        f"(average confidence {worst_crop.average_confidence}/100)."
    )

    return GapResponse(
        total_seeds=len(seeds),
        traits_unknown_share=round(unknown_traits / trait_slots, 2) if trait_slots else 0,
        low_evidence_share=round(low_evidence / len(seeds), 2),
        by_crop=by_crop,
        by_state=by_state,
        by_stress=by_stress,
        actions=actions,
    )
