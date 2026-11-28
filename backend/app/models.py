"""SQLAlchemy models for the seed biodiversity platform."""

from sqlalchemy import Column, DateTime, Float, ForeignKey, Integer, String, Text, func

from app.database import Base


class SeedVariety(Base):
    """A traditional crop variety, landrace or farmers' variety."""

    __tablename__ = "seed_varieties"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String(120), nullable=False, index=True)
    local_name = Column(String(160))
    crop = Column(String(80), nullable=False, index=True)
    category = Column(String(60))
    state = Column(String(80), index=True)
    district = Column(String(80))
    agro_climatic_zone = Column(String(120), index=True)
    season = Column(String(40))
    duration_days = Column(Integer)
    grain_type = Column(String(80))
    description = Column(Text)

    drought_tolerance = Column(String(20), default="unknown")
    flood_tolerance = Column(String(20), default="unknown")
    salinity_tolerance = Column(String(20), default="unknown")
    heat_tolerance = Column(String(20), default="unknown")

    soil_types = Column(String(300))

    evidence_source = Column(String(300))
    evidence_type = Column(String(80))
    evidence_year = Column(Integer)
    evidence_confidence = Column(Integer, default=0)

    @property
    def soil_type_list(self):
        return [item.strip() for item in (self.soil_types or "").split("|") if item.strip()]

    def tolerance(self, stress: str) -> str:
        return getattr(self, f"{stress.lower()}_tolerance", "unknown") or "unknown"


class Region(Base):
    """A district-level climate and soil profile."""

    __tablename__ = "regions"

    id = Column(Integer, primary_key=True, index=True)
    state = Column(String(80), nullable=False, index=True)
    district = Column(String(80), nullable=False, index=True)
    latitude = Column(Float)
    longitude = Column(Float)

    agro_climatic_zone = Column(String(120), index=True)
    climate_zone = Column(String(80))
    annual_rainfall_mm = Column(Integer)
    rainy_days = Column(Integer)
    avg_temp_c = Column(Float)
    max_temp_c = Column(Float)
    rainfall_variability_pct = Column(Integer)
    drought_months = Column(Integer)
    primary_stress = Column(String(40), index=True)
    secondary_stress = Column(String(40))

    soil_type = Column(String(80), index=True)
    soil_order = Column(String(60))
    ph_min = Column(Float)
    ph_max = Column(Float)
    organic_carbon_pct = Column(Float)
    texture = Column(String(80))
    water_holding_capacity = Column(String(40))
    drainage = Column(String(40))

    climate_source = Column(String(200))
    soil_source = Column(String(200))


# ---------------------------------------------------------------------------
# AgriCycle — intercropping and agricultural waste management
# ---------------------------------------------------------------------------


class Farm(Base):
    """A farm profile used by the AgriCycle planner."""

    __tablename__ = "agricycle_farms"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String(120), nullable=False)
    state = Column(String(80), nullable=False, index=True)
    district = Column(String(80), nullable=False)
    land_area_ha = Column(Float, nullable=False)
    soil_type = Column(String(80))
    water_availability = Column(String(20))
    season = Column(String(20), nullable=False)
    created_at = Column(DateTime, server_default=func.now())


class CropPlan(Base):
    """A chosen main crop + intercrop combination for a farm."""

    __tablename__ = "agricycle_crop_plans"

    id = Column(Integer, primary_key=True, index=True)
    farm_id = Column(Integer, ForeignKey("agricycle_farms.id"), nullable=False, index=True)
    main_crop = Column(String(80), nullable=False)
    intercrop = Column(String(80), nullable=False)
    area_ha = Column(Float)
    main_area_ha = Column(Float)
    intercrop_area_ha = Column(Float)
    score = Column(Float)
    band = Column(String(40))
    arrangement = Column(Text)
    created_at = Column(DateTime, server_default=func.now())


class ResidueRecord(Base):
    """Residue quantity recorded for a crop plan."""

    __tablename__ = "agricycle_residues"

    id = Column(Integer, primary_key=True, index=True)
    plan_id = Column(Integer, ForeignKey("agricycle_crop_plans.id"), nullable=False, index=True)
    crop = Column(String(80), nullable=False)
    residue_type = Column(String(80), nullable=False)
    quantity_kg = Column(Float, nullable=False, default=0)
    created_at = Column(DateTime, server_default=func.now())


class WasteRecommendation(Base):
    """The processing method chosen for a residue record."""

    __tablename__ = "agricycle_waste_recommendations"

    id = Column(Integer, primary_key=True, index=True)
    residue_id = Column(Integer, ForeignKey("agricycle_residues.id"), nullable=False, index=True)
    method = Column(String(40), nullable=False)
    label = Column(String(80), nullable=False)
    rationale = Column(Text)
    output_label = Column(String(80))
    estimated_output_kg = Column(Float)
    duration = Column(String(60))
    created_at = Column(DateTime, server_default=func.now())


class ReuseRecord(Base):
    """A resource-recovery record linking a residue to a farm reuse."""

    __tablename__ = "agricycle_reuse_records"

    id = Column(Integer, primary_key=True, index=True)
    farm_id = Column(Integer, ForeignKey("agricycle_farms.id"), nullable=False, index=True)
    residue_id = Column(Integer, ForeignKey("agricycle_residues.id"), nullable=False)
    use_label = Column(String(120), nullable=False)
    quantity_kg = Column(Float, default=0)
    measured = Column(Integer, default=0)
    created_at = Column(DateTime, server_default=func.now())
