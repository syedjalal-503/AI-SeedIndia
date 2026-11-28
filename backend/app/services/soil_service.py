"""Soil compatibility helpers."""

SOIL_GROUPS = {
    "Alluvial Soil": {"Alluvial Soil", "Clay Soil"},
    "Clay Soil": {"Clay Soil", "Alluvial Soil"},
    "Black Soil": {"Black Soil", "Clay Soil"},
    "Red Soil": {"Red Soil", "Loamy Soil"},
    "Sandy Soil": {"Sandy Soil", "Sandy Saline Soil"},
    "Sandy Saline Soil": {"Sandy Saline Soil", "Sandy Soil"},
    "Loamy Soil": {"Loamy Soil", "Alluvial Soil", "Red Soil"},
    "Laterite Soil": {"Laterite Soil", "Red Soil"},
    "Brown Forest Soil": {"Brown Forest Soil", "Loamy Soil"},
}

DRAINAGE_BY_SOIL = {
    "Clay Soil": "poor",
    "Alluvial Soil": "poor",
    "Sandy Soil": "excessive",
    "Sandy Saline Soil": "excessive",
}


def soil_fit(seed_soils: list[str], region_soil: str | None) -> tuple[float, str]:
    """Return a 20-point soil component and a human readable explanation."""
    if not region_soil:
        return 0.0, "No soil profile is recorded for this region."
    if not seed_soils:
        return 0.0, "The variety record does not list compatible soils."

    if region_soil in seed_soils:
        return 20.0, f"Region soil ({region_soil}) is listed for this variety."

    adjacent = SOIL_GROUPS.get(region_soil, {region_soil})
    related = [soil for soil in seed_soils if soil in adjacent]
    if related:
        return 12.0, (
            f"Region soil ({region_soil}) is not listed directly, but is comparable "
            f"with recorded soils: {', '.join(related)}."
        )

    return 4.0, (
        f"Region soil ({region_soil}) is not recorded as compatible with this "
        f"variety ({', '.join(seed_soils)})."
    )
