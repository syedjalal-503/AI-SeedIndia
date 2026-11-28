"""Regional climate and soil profile endpoints."""

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from app.database import get_db
from app.models import Region
from app.schemas import RecommendationItem, RecommendationRequest, RegionBase
from app.serializers import region_out
from app.services.recommendation_engine import recommend

router = APIRouter(prefix="/api/regions", tags=["regions"])


@router.get("", response_model=list[RegionBase])
def list_regions(
    db: Session = Depends(get_db),
    state: str | None = None,
    stress: str | None = None,
):
    query = db.query(Region)
    if state and state.lower() != "all":
        query = query.filter(Region.state.ilike(state))
    if stress and stress.lower() != "all":
        query = query.filter(
            (Region.primary_stress.ilike(stress)) | (Region.secondary_stress.ilike(stress))
        )
    return [region_out(region) for region in query.order_by(Region.state).all()]


@router.get("/{region_id}", response_model=RegionBase)
def get_region(region_id: int, db: Session = Depends(get_db)):
    region = db.query(Region).filter(Region.id == region_id).first()
    if not region:
        raise HTTPException(status_code=404, detail="Region not found.")
    return region_out(region)


@router.get("/{region_id}/recommendations", response_model=list[RecommendationItem])
def region_recommendations(
    region_id: int,
    crop: str | None = None,
    limit: int = 4,
    db: Session = Depends(get_db),
):
    region = db.query(Region).filter(Region.id == region_id).first()
    if not region:
        raise HTTPException(status_code=404, detail="Region not found.")

    response = recommend(
        db,
        RecommendationRequest(
            state=region.state,
            district=region.district,
            crop=crop,
            limit=limit,
        ),
    )
    return response.results
