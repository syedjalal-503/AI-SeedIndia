"""Load curated CSV datasets into the local database."""

import csv
import os

from sqlalchemy.orm import Session

from app.database import SessionLocal
from app.models import Region, SeedVariety

DATA_DIR = os.path.join(os.path.dirname(os.path.abspath(__file__)), "data")

TOLERANCE_FIELDS = (
    "drought_tolerance",
    "flood_tolerance",
    "salinity_tolerance",
    "heat_tolerance",
)

INT_FIELDS = ("duration_days", "evidence_year", "evidence_confidence")


def _read(name: str) -> list[dict]:
    path = os.path.join(DATA_DIR, name)
    with open(path, newline="", encoding="utf-8") as handle:
        return list(csv.DictReader(handle))


def _clean_int(value: str):
    value = (value or "").strip()
    if not value:
        return None
    try:
        return int(value)
    except ValueError:
        return None


def _clean_float(value: str):
    value = (value or "").strip()
    if not value:
        return None
    try:
        return float(value)
    except ValueError:
        return None


def load_seeds(db: Session) -> int:
    rows = _read("seed_varieties.csv")
    for row in rows:
        seed = SeedVariety(
            id=int(row["id"]),
            name=row["name"],
            local_name=row.get("local_name") or None,
            crop=row["crop"],
            category=row.get("category") or None,
            state=row.get("state") or None,
            district=row.get("district") or None,
            agro_climatic_zone=row.get("agro_climatic_zone") or None,
            season=row.get("season") or None,
            duration_days=_clean_int(row.get("duration_days", "")),
            grain_type=row.get("grain_type") or None,
            description=row.get("description") or None,
            soil_types=row.get("soil_types") or "",
            evidence_source=row.get("evidence_source") or None,
            evidence_type=row.get("evidence_type") or "unrecorded",
            evidence_year=_clean_int(row.get("evidence_year", "")),
            evidence_confidence=_clean_int(row.get("evidence_confidence", "")) or 0,
        )
        for field in TOLERANCE_FIELDS:
            setattr(seed, field, (row.get(field) or "unknown").strip().lower())
        db.add(seed)
    db.commit()
    return len(rows)


def load_regions(db: Session) -> int:
    climate = {row["region_id"]: row for row in _read("climate_data.csv")}
    soils = {row["region_id"]: row for row in _read("soil_data.csv")}

    for region_id, row in climate.items():
        soil = soils.get(region_id, {})
        db.add(
            Region(
                id=int(region_id),
                state=row["state"],
                district=row["district"],
                latitude=_clean_float(row.get("latitude", "")),
                longitude=_clean_float(row.get("longitude", "")),
                agro_climatic_zone=row.get("agro_climatic_zone") or None,
                climate_zone=row.get("climate_zone") or None,
                annual_rainfall_mm=_clean_int(row.get("annual_rainfall_mm", "")),
                rainy_days=_clean_int(row.get("rainy_days", "")),
                avg_temp_c=_clean_float(row.get("avg_temp_c", "")),
                max_temp_c=_clean_float(row.get("max_temp_c", "")),
                rainfall_variability_pct=_clean_int(row.get("rainfall_variability_pct", "")),
                drought_months=_clean_int(row.get("drought_months", "")),
                primary_stress=row.get("primary_stress") or None,
                secondary_stress=row.get("secondary_stress") or None,
                soil_type=soil.get("soil_type") or None,
                soil_order=soil.get("soil_order") or None,
                ph_min=_clean_float(soil.get("ph_min", "")),
                ph_max=_clean_float(soil.get("ph_max", "")),
                organic_carbon_pct=_clean_float(soil.get("organic_carbon_pct", "")),
                texture=soil.get("texture") or None,
                water_holding_capacity=soil.get("water_holding_capacity") or None,
                drainage=soil.get("drainage") or None,
                climate_source=row.get("source") or None,
                soil_source=soil.get("source") or None,
            )
        )
    db.commit()
    return len(climate)


def seed_database(force: bool = False) -> dict:
    """Populate the database with the curated datasets when it is empty."""
    db = SessionLocal()
    try:
        if force:
            db.query(SeedVariety).delete()
            db.query(Region).delete()
            db.commit()

        seed_count = db.query(SeedVariety).count()
        region_count = db.query(Region).count()

        loaded = {"seeds": 0, "regions": 0}
        if seed_count == 0:
            loaded["seeds"] = load_seeds(db)
        if region_count == 0:
            loaded["regions"] = load_regions(db)
        return loaded
    finally:
        db.close()
