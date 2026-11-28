"""Evidence qualification and data-gap reporting."""

from app.models import SeedVariety
from app.schemas import EvidenceDetail

TRAIT_LABELS = {
    "drought": "drought",
    "flood": "flood",
    "salinity": "salinity",
    "heat": "heat",
}

TOLERANCE_LABELS = {
    "high": "high tolerance",
    "moderate": "moderate tolerance",
    "low": "low tolerance",
    "unknown": "not recorded",
}


def evidence_level(confidence: int | None) -> str:
    value = confidence or 0
    if value >= 75:
        return "strong"
    if value >= 50:
        return "moderate"
    if value >= 30:
        return "limited"
    return "none"


def build_evidence(seed: SeedVariety) -> EvidenceDetail:
    return EvidenceDetail(
        source=seed.evidence_source or "No source recorded",
        type=seed.evidence_type or "unrecorded",
        year=seed.evidence_year,
        confidence=seed.evidence_confidence or 0,
        level=evidence_level(seed.evidence_confidence),
    )


def evidence_score(seed: SeedVariety) -> float:
    """Up to 15 points, scaled from the recorded evidence confidence."""
    return round(((seed.evidence_confidence or 0) / 100) * 15, 1)


def trait_gaps(seed: SeedVariety, stress: str | None = None) -> list[str]:
    gaps = []
    stresses = [stress] if stress else ["Drought", "Flood", "Salinity", "Heat"]

    for item in stresses:
        value = seed.tolerance(item)
        if value == "unknown":
            gaps.append(f"{item} tolerance is not recorded for this variety.")

    if not seed.soil_type_list:
        gaps.append("Compatible soil types are not recorded.")
    if (seed.evidence_confidence or 0) < 50:
        gaps.append(
            f"Evidence confidence is low ({seed.evidence_confidence or 0}/100); "
            "the record has not been independently evaluated."
        )
    if not seed.evidence_source:
        gaps.append("No source document is attached to this record.")
    if seed.evidence_year and seed.evidence_year < 2015:
        gaps.append(
            f"The most recent attached evidence dates from {seed.evidence_year}."
        )
    return gaps


def describe_trait(seed: SeedVariety, stress: str) -> str:
    value = seed.tolerance(stress)
    label = TOLERANCE_LABELS.get(value, value)
    return f"{stress} {label}"
