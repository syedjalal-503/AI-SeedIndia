"""Recommendation endpoint."""

from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.database import get_db
from app.schemas import RecommendationRequest, RecommendationResponse
from app.services.recommendation_engine import recommend

router = APIRouter(prefix="/api/recommendations", tags=["recommendations"])


@router.post("", response_model=RecommendationResponse)
def create_recommendation(
    request: RecommendationRequest, db: Session = Depends(get_db)
):
    return recommend(db, request)
