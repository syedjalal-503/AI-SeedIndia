"""Seed variety endpoints."""

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy import func
from sqlalchemy.orm import Session

from app.database import get_db
from app.models import SeedVariety
from app.schemas import SeedDetail
from app.serializers import seed_detail, seed_summary
from app.services import evidence_service

router = APIRouter(prefix="/api/seeds", tags=["seeds"])

STRESSES = ("drought", "flood", "salinity", "heat")


def _detail(seed: SeedVariety) -> SeedDetail:
    return seed_detail(seed, evidence_service.build_evidence(seed))


@router.get("", response_model=list[SeedDetail])
def list_seeds(
    db: Session = Depends(get_db),
    q: str | None = Query(default=None, description="Free-text search on name, crop or state"),
    crop: str | None = None,
    state: str | None = None,
    stress: str | None = Query(default=None, description="drought | flood | salinity | heat"),
    min_tolerance: str | None = Query(
        default=None, description="high | moderate | low — applied to the stress filter"
    ),
    min_confidence: int | None = Query(default=None, ge=0, le=100),
    limit: int = Query(default=100, ge=1, le=500),
):
    query = db.query(SeedVariety)

    if q:
        term = f"%{q.strip()}%"
        query = query.filter(
            SeedVariety.name.ilike(term)
            | SeedVariety.local_name.ilike(term)
            | SeedVariety.crop.ilike(term)
            | SeedVariety.state.ilike(term)
            | SeedVariety.district.ilike(term)
        )

    if crop and crop.lower() != "all":
        query = query.filter(SeedVariety.crop.ilike(crop))
    if state and state.lower() != "all":
        query = query.filter(SeedVariety.state.ilike(state))
    if min_confidence is not None:
        query = query.filter(SeedVariety.evidence_confidence >= min_confidence)

    if stress:
        key = stress.strip().lower()
        if key not in STRESSES:
            raise HTTPException(status_code=400, detail=f"Unknown stress '{stress}'.")
        column = getattr(SeedVariety, f"{key}_tolerance")
        if min_tolerance:
            order = {"low": 1, "moderate": 2, "high": 3}
            if min_tolerance.lower() not in order:
                raise HTTPException(
                    status_code=400, detail="min_tolerance must be low, moderate or high."
                )
            allowed = [name for name, rank in order.items() if rank >= order[min_tolerance.lower()]]
            query = query.filter(column.in_(allowed))
        else:
            query = query.filter(column != "unknown")

    seeds = query.order_by(SeedVariety.name).limit(limit).all()
    return [_detail(seed) for seed in seeds]


@router.get("/filters")
def seed_filters(db: Session = Depends(get_db)):
    crops = [row[0] for row in db.query(SeedVariety.crop).distinct().order_by(SeedVariety.crop)]
    states = [row[0] for row in db.query(SeedVariety.state).distinct().order_by(SeedVariety.state)]
    zones = [
        row[0]
        for row in db.query(SeedVariety.agro_climatic_zone)
        .distinct()
        .order_by(SeedVariety.agro_climatic_zone)
        if row[0]
    ]
    soils = sorted(
        {
            soil
            for (joined,) in db.query(SeedVariety.soil_types).distinct()
            for soil in (joined or "").split("|")
            if soil
        }
    )

    coverage = {}
    for stress in STRESSES:
        column = getattr(SeedVariety, f"{stress}_tolerance")
        coverage[stress] = (
            db.query(func.count(SeedVariety.id)).filter(column != "unknown").scalar() or 0
        )

    return {
        "crops": [crop for crop in crops if crop],
        "states": [state for state in states if state],
        "zones": zones,
        "soils": soils,
        "stress_coverage": coverage,
        "total": db.query(func.count(SeedVariety.id)).scalar() or 0,
    }


@router.get("/{seed_id}", response_model=SeedDetail)
def get_seed(seed_id: int, db: Session = Depends(get_db)):
    seed = db.query(SeedVariety).filter(SeedVariety.id == seed_id).first()
    if not seed:
        raise HTTPException(status_code=404, detail="Seed variety not found.")
    return _detail(seed)


@router.get("/{seed_id}/similar", response_model=list[SeedDetail])
def similar_seeds(seed_id: int, db: Session = Depends(get_db), limit: int = 4):
    seed = db.query(SeedVariety).filter(SeedVariety.id == seed_id).first()
    if not seed:
        raise HTTPException(status_code=404, detail="Seed variety not found.")

    candidates = (
        db.query(SeedVariety)
        .filter(SeedVariety.crop == seed.crop, SeedVariety.id != seed.id)
        .all()
    )

    def affinity(other: SeedVariety) -> int:
        score = 0
        for stress in ("Drought", "Flood", "Salinity", "Heat"):
            if seed.tolerance(stress) == other.tolerance(stress) != "unknown":
                score += 1
        if seed.agro_climatic_zone == other.agro_climatic_zone:
            score += 1
        return score

    candidates.sort(key=lambda other: (-affinity(other), other.name))
    return [_detail(other) for other in candidates[:limit]]
