"""Model to schema conversions."""

from app.models import Region, SeedVariety
from app.schemas import (
    RegionBase,
    SeedBase,
    SeedDetail,
    SeedSummary,
    TraitProfile,
)


def traits(seed: SeedVariety) -> TraitProfile:
    return TraitProfile(
        drought=seed.tolerance("Drought"),
        flood=seed.tolerance("Flood"),
        salinity=seed.tolerance("Salinity"),
        heat=seed.tolerance("Heat"),
    )


def seed_base(seed: SeedVariety) -> SeedBase:
    return SeedBase(
        id=seed.id,
        name=seed.name,
        local_name=seed.local_name,
        crop=seed.crop,
        category=seed.category,
        state=seed.state,
        district=seed.district,
        agro_climatic_zone=seed.agro_climatic_zone,
        season=seed.season,
        duration_days=seed.duration_days,
        grain_type=seed.grain_type,
        description=seed.description,
        traits=traits(seed),
        soil_types=seed.soil_type_list,
    )


def seed_detail(seed: SeedVariety, evidence) -> SeedDetail:
    return SeedDetail(**seed_base(seed).model_dump(), evidence=evidence)


def seed_summary(seed: SeedVariety) -> SeedSummary:
    return SeedSummary(
        id=seed.id,
        name=seed.name,
        crop=seed.crop,
        state=seed.state,
        traits=traits(seed),
        evidence_confidence=seed.evidence_confidence or 0,
    )


def region_out(region: Region) -> RegionBase:
    return RegionBase(
        id=region.id,
        state=region.state,
        district=region.district,
        latitude=region.latitude,
        longitude=region.longitude,
        agro_climatic_zone=region.agro_climatic_zone,
        climate_zone=region.climate_zone,
        annual_rainfall_mm=region.annual_rainfall_mm,
        rainy_days=region.rainy_days,
        avg_temp_c=region.avg_temp_c,
        max_temp_c=region.max_temp_c,
        rainfall_variability_pct=region.rainfall_variability_pct,
        drought_months=region.drought_months,
        primary_stress=region.primary_stress,
        secondary_stress=region.secondary_stress,
        soil_type=region.soil_type,
        soil_order=region.soil_order,
        ph_min=region.ph_min,
        ph_max=region.ph_max,
        organic_carbon_pct=region.organic_carbon_pct,
        texture=region.texture,
        water_holding_capacity=region.water_holding_capacity,
        drainage=region.drainage,
    )
