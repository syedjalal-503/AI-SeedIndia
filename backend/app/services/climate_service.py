"""Climate helpers: region lookup and rainfall suitability."""

from sqlalchemy.orm import Session

from app.models import Region

STRESSES = ("Drought", "Flood", "Salinity", "Heat")

# Indicative seasonal water requirement bands (mm), used only to compare a
# region's rainfall regime with the crop group it belongs to.
CROP_WATER_BANDS = {
    "Rice": (900, 3000),
    "Wheat": (400, 1100),
    "Millet": (300, 900),
    "Sorghum": (400, 900),
    "Pulse": (350, 900),
    "Oilseed": (300, 800),
    "Fibre": (400, 1000),
    "Tuber": (800, 2200),
}


def find_region(db: Session, state: str, district: str | None = None) -> Region | None:
    query = db.query(Region).filter(Region.state.ilike(state.strip()))
    if district and district.strip():
        exact = query.filter(Region.district.ilike(district.strip())).first()
        if exact:
            return exact
        partial = query.filter(Region.district.ilike(f"%{district.strip()}%")).first()
        if partial:
            return partial
    return query.order_by(Region.id).first()


def region_stress_profile(region: Region) -> list[dict]:
    """Ordered stress list for a region, derived from its climate record."""
    profile = []
    for stress in (region.primary_stress, region.secondary_stress):
        if stress and stress not in [item["stress"] for item in profile]:
            profile.append(
                {
                    "stress": stress,
                    "role": "primary" if not profile else "secondary",
                }
            )
    return profile


def rainfall_fit(crop: str | None, region: Region) -> tuple[float, str | None]:
    """Compare a crop water band with the region's annual rainfall."""
    rainfall = region.annual_rainfall_mm
    band = CROP_WATER_BANDS.get(crop or "")
    if rainfall is None or band is None:
        return 0.0, f"No rainfall suitability band recorded for {crop or 'this crop'}."

    low, high = band
    if low <= rainfall <= high:
        return 10.0, None

    deviation = (low - rainfall) / low if rainfall < low else (rainfall - high) / high
    if deviation <= 0.25:
        return 6.0, (
            f"Annual rainfall ({rainfall} mm) is outside the typical "
            f"{low}-{high} mm band for {crop} by {deviation * 100:.0f}%."
        )
    return 2.0, (
        f"Annual rainfall ({rainfall} mm) differs sharply from the typical "
        f"{low}-{high} mm band for {crop}."
    )


def variability_note(region: Region) -> str | None:
    if region.rainfall_variability_pct is None:
        return None
    if region.rainfall_variability_pct >= 30:
        return (
            f"Rainfall variability is high ({region.rainfall_variability_pct}%), "
            "so a single seasonal average should not be treated as a reliable guide."
        )
    if region.rainfall_variability_pct >= 22:
        return (
            f"Rainfall variability is moderate to high "
            f"({region.rainfall_variability_pct}%)."
        )
    return None
