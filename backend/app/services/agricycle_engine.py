"""Rule-based AgriCycle engine: intercrop planning, residue reuse, impact.

The engine is deliberately transparent: every score component and every
quantity carries a reason, and anything that is not measured is labelled as an
estimate. It never predicts yield, profit or fertiliser equivalence.
"""

from sqlalchemy.orm import Session

from app.models import CropPlan, Farm, ResidueRecord, WasteRecommendation
from app.services import agricycle_catalog as catalog, soil_service

WEIGHTS = {"pairing": 30, "water": 15, "season": 10, "soil": 15, "residue": 15, "climate": 15}

TOLERANCE_POINTS = {"high": 1.0, "moderate": 0.66, "low": 0.3, "unknown": 0.0}
WATER_RANK = {"low": 1, "medium": 2, "high": 3}

# Indicative nitrogen content of compost / vermicompost, used only for a
# clearly-labelled, order-of-magnitude saving. Not a fertiliser recommendation.
COMPOST_NITROGEN_SHARE = 0.006


def crop_options() -> list[dict]:
    return [
        {
            "name": name,
            "family": crop["family"],
            "seasons": crop["seasons"],
            "water": crop["water"],
            "fixes_nitrogen": crop["fixes_nitrogen"],
            "duration_days": list(crop["duration_days"]),
            "residues": [item["type"] for item in crop["residues"]],
        }
        for name, crop in sorted(catalog.CROPS.items())
    ]


def _matches(season: str, crop: dict) -> bool:
    return any(item.lower() == (season or "").lower() for item in crop["seasons"])


def _climate_component(main: dict, inter: dict, region) -> tuple[float, str]:
    stress = (region.primary_stress or "Drought").lower()
    if stress not in ("drought", "flood", "salinity", "heat"):
        return 0.0, "No climate stress is recorded for this district."
    main_points = TOLERANCE_POINTS.get(main["traits"].get(stress, "unknown"), 0.0)
    inter_points = TOLERANCE_POINTS.get(inter["traits"].get(stress, "unknown"), 0.0)
    average = (main_points + inter_points) / 2
    return (
        round(average * WEIGHTS["climate"], 1),
        f"District primary stress is {region.primary_stress.lower()}; "
        f"{region.district} records "
        f"{main['traits'].get(stress, 'unknown')} tolerance for the main crop and "
        f"{inter['traits'].get(stress, 'unknown')} for the intercrop (general crop guidance, not a local trial).",
    )


def _soil_component(main: dict, inter: dict, region) -> tuple[float, str]:
    main_fit, _ = soil_service.soil_fit(main["soils"], region.soil_type)
    inter_fit, _ = soil_service.soil_fit(inter["soils"], region.soil_type)
    average = ((main_fit + inter_fit) / 2) / 20 * WEIGHTS["soil"]
    listed = []
    if region.soil_type in main["soils"]:
        listed.append("main crop")
    if region.soil_type in inter["soils"]:
        listed.append("intercrop")
    if listed:
        reason = f"{region.soil_type} is listed for the {' and '.join(listed)}."
    else:
        reason = (
            f"{region.soil_type} is not listed for either crop; comparable soils were "
            "used instead, so this component is partial."
        )
    return round(average, 1), reason


def _duration_fit(main: dict, inter: dict) -> tuple[bool, str]:
    main_low, main_high = main["duration_days"]
    inter_low, inter_high = inter["duration_days"]
    if inter_high <= main_high + 15:
        return True, (
            f"The intercrop ({inter_low}–{inter_high} days) finishes within, or close to, "
            f"the main crop window ({main_low}–{main_high} days), so the main harvest is not delayed."
        )
    return False, (
        f"The intercrop ({inter_low}–{inter_high} days) runs longer than the main crop "
        f"({main_low}–{main_high} days), so it needs to be managed as a relay/after-harvest crop."
    )


def evaluate_pair(main_name: str, inter_name: str, farm: Farm, region) -> dict:
    main = catalog.CROPS[main_name]
    inter = catalog.CROPS[inter_name]
    reasons: list[str] = []
    risks: list[str] = []
    gaps: list[str] = []

    # --- pairing / mechanism (30) ---
    pairing = 4.0
    pattern = catalog.PAIR_PATTERNS.get((main_name, inter_name)) or catalog.PAIR_PATTERNS.get(
        (inter_name, main_name)
    )
    caution = catalog.PAIR_CAUTIONS.get((main_name, inter_name)) or catalog.PAIR_CAUTIONS.get(
        (inter_name, main_name)
    )

    if inter["fixes_nitrogen"] and not main["fixes_nitrogen"]:
        pairing += 14
        reasons.append(
            f"{inter_name} is a legume and fixes nitrogen, which complements the cereal "
            f"or non-legume main crop, {main_name}."
        )
    elif inter["fixes_nitrogen"] and main["fixes_nitrogen"]:
        pairing += 4
        risks.append("Both crops are legumes, so the nitrogen benefit is not complementary.")

    if main["canopy"] != inter["canopy"]:
        pairing += 5
        reasons.append(
            f"Canopy heights differ ({main['canopy']} main crop, {inter['canopy']} intercrop), "
            "so the two crops can share light instead of shading each other out."
        )
    else:
        pairing -= 5
        risks.append(
            f"Both crops have a {main['canopy']} canopy, so they compete directly for light."
        )

    duration_ok, duration_note = _duration_fit(main, inter)
    if duration_ok:
        pairing += 4
        reasons.append(duration_note)
    else:
        risks.append(duration_note)

    if pattern:
        pairing += 5
        reasons.append(f"Documented intercrop pattern: {pattern['mechanism']}")
    else:
        gaps.append(
            "No documented row-ratio or spacing guidance is recorded for this pair in the "
            "AgriCycle catalogue; confirm with the local KVK before planting."
        )

    if main["family"] == inter["family"]:
        pairing -= 8
        risks.append(
            f"Both crops are {main['family']}s and share pests and nutrient demands, "
            "so the rotation benefit is limited."
        )
    if caution:
        pairing -= 4
        risks.append(caution)

    pairing = max(0.0, min(float(WEIGHTS["pairing"]), pairing))

    # --- water (15) ---
    farm_water = WATER_RANK.get((farm.water_availability or "").lower(), 2)
    main_need = WATER_RANK.get(main["water"].lower(), 2)
    inter_need = WATER_RANK.get(inter["water"].lower(), 2)
    water_points = 0.0
    if main_need <= farm_water:
        water_points += 7.5
        reasons.append(
            f"Main crop water demand ({main['water'].lower()}) fits the recorded availability "
            f"({farm.water_availability.lower()})."
        )
    else:
        risks.append(
            f"Main crop needs {main['water'].lower()} water but the farm has "
            f"{farm.water_availability.lower()} availability; irrigation would be required."
        )
    if inter_need <= farm_water:
        water_points += 7.5
        reasons.append(
            f"Intercrop water demand ({inter['water'].lower()}) also fits the recorded availability."
        )
    else:
        risks.append(
            f"Intercrop needs {inter['water'].lower()} water, above the recorded availability."
        )
    if main_need >= 3 and inter_need >= 3:
        risks.append("Both crops are high-water users, so competition for irrigation is likely.")

    # --- season (10) ---
    season_points = 0.0
    main_season_ok = _matches(farm.season, main)
    inter_season_ok = _matches(farm.season, inter)
    if main_season_ok:
        season_points += 5
    else:
        risks.append(
            f"{main_name} is not normally grown in {farm.season} "
            f"(recorded seasons: {', '.join(main['seasons'])})."
        )
    if inter_season_ok:
        season_points += 5
        reasons.append(f"Both crops fit the recorded {farm.season} season.")
    else:
        risks.append(
            f"{inter_name} is not normally grown in {farm.season} "
            f"(recorded seasons: {', '.join(inter['seasons'])})."
        )

    # --- soil (15) ---
    soil_points, soil_reason = _soil_component(main, inter, region)
    reasons.append(soil_reason)
    if soil_points < WEIGHTS["soil"] / 2:
        gaps.append("Soil suitability is uncertain for this district; a soil test is advised.")

    # --- residue synergy (15) ---
    main_residues = main["residues"]
    inter_residues = inter["residues"]
    main_uses = {use for residue in main_residues for use in residue["best_uses"]}
    inter_uses = {use for residue in inter_residues for use in residue["best_uses"]}
    shared = main_uses & inter_uses
    residue_points = min(15.0, 5.0 + len(shared) * 2.5)
    if shared:
        reasons.append(
            "Residues from both crops share viable reuse routes "
            f"({', '.join(sorted(shared))}), so they can be processed together."
        )
    if inter["fixes_nitrogen"] and main["family"] == "cereal":
        residue_points = min(15.0, residue_points + 3)
        reasons.append(
            "Legume haulms supply nitrogen that helps compost the carbon-rich cereal straw."
        )
    if not shared:
        gaps.append(
            "The two residues do not share a reuse method in the catalogue, so they would "
            "need separate handling."
        )

    # --- climate (15) ---
    climate_points, climate_reason = _climate_component(main, inter, region)
    reasons.append(climate_reason)

    total = round(pairing + water_points + season_points + soil_points + residue_points + climate_points, 1)
    total = min(100.0, total)

    if region is None:
        gaps.append("No district climate and soil profile exists for this location.")

    return {
        "main_crop": main_name,
        "intercrop": inter_name,
        "score": total,
        "band": score_band(total),
        "breakdown": {
            "pairing": round(pairing, 1),
            "water": round(water_points, 1),
            "season": round(season_points, 1),
            "soil": round(soil_points, 1),
            "residue_synergy": round(residue_points, 1),
            "climate": round(climate_points, 1),
        },
        "arrangement": pattern["row_ratio"] if pattern else None,
        "mechanism": pattern["mechanism"] if pattern else None,
        "reasons": reasons,
        "risks": risks,
        "gaps": gaps,
        "residue_preview": build_preview(main_name, inter_name, farm.land_area_ha),
    }


def score_band(score: float) -> str:
    if score >= 75:
        return "Strong fit"
    if score >= 60:
        return "Good fit"
    if score >= 45:
        return "Partial fit"
    return "Weak fit"


def build_preview(main_name: str, inter_name: str, area_ha: float | None) -> list[dict]:
    preview = []
    for crop_name, share in ((main_name, 0.75), (inter_name, 0.25)):
        crop = catalog.CROPS[crop_name]
        preview.append(
            {
                "crop": crop_name,
                "typical_area_share_pct": int(share * 100) if area_ha else None,
                "residues": [
                    {
                        "type": residue["type"],
                        "share_pct": residue["share_pct"],
                        "note": residue["note"],
                        "direct_reuse": "mulch" in residue["best_uses"]
                        or "livestock_feed" in residue["best_uses"],
                        "best_uses": residue["best_uses"],
                    }
                    for residue in crop["residues"]
                ],
            }
        )
    return preview


def rank_combinations(farm: Farm, region, main_crop: str | None, preferred: str | None) -> list[dict]:
    if main_crop not in catalog.CROPS:
        return []
    candidates = [name for name in catalog.CROPS if name != main_crop]
    in_season = [name for name in candidates if _matches(farm.season, catalog.CROPS[name])]
    pool = in_season or candidates

    scored = [evaluate_pair(main_crop, name, farm, region) for name in pool]
    scored.sort(key=lambda item: (-item["score"], item["intercrop"]))

    if preferred and preferred in catalog.CROPS and preferred != main_crop:
        chosen = next((item for item in scored if item["intercrop"] == preferred), None)
        if chosen is None:
            chosen = evaluate_pair(main_crop, preferred, farm, region)
            chosen["risks"].append(
                f"{preferred} is outside the recorded {farm.season} season for this comparison, "
                "so it is shown separately."
            )
        scored = [chosen] + [item for item in scored if item["intercrop"] != preferred]

    return scored[:8]


def analyse_residues(residue_rows: list[dict], area_ha: float | None = None) -> list[dict]:
    """Attach ranked reuse methods to each residue row."""
    output = []
    for row in residue_rows:
        crop = catalog.CROPS.get(row["crop"])
        if crop is None:
            continue
        residue = next(
            (item for item in crop["residues"] if item["type"] == row["residue_type"]), None
        )
        if residue is None:
            continue
        quantity = float(row.get("quantity_kg") or 0)
        methods = []
        for index, key in enumerate(residue["best_uses"]):
            method = catalog.METHODS[key]
            estimate = (
                round(quantity * method["mass_factor"], 1)
                if quantity and method["mass_factor"]
                else None
            )
            methods.append(
                {
                    "method": key,
                    "label": method["label"],
                    "recommended": index == 0,
                    "rationale": method_rationale(key, residue, quantity),
                    "output_label": method["output_label"],
                    "estimated_output_kg": estimate,
                    "duration": method["duration"],
                    "requirements": method["requirements"],
                    "benefits": method["benefits"],
                    "safety": method["safety"],
                    "evidence": method["evidence"],
                }
            )
        output.append(
            {
                "id": row.get("id"),
                "crop": row["crop"],
                "residue_type": residue["type"],
                "quantity_kg": quantity or None,
                "share_pct": residue["share_pct"],
                "note": residue["note"],
                "direct_reuse": any(
                    method in ("mulch", "livestock_feed") for method in residue["best_uses"]
                ),
                "methods": methods,
            }
        )
    return output


def method_rationale(key: str, residue: dict, quantity: float) -> str:
    match = {
        "compost": f"{residue['type'].lower()} is a bulky carbon source and composts reliably when layered with a nitrogen source.",
        "vermicompost": f"{residue['type'].lower()} works as a vermicompost feedstock after partial decomposition.",
        "mulch": f"{residue['type'].lower()} can be spread as soil cover without processing.",
        "biogas": f"{residue['type'].lower()} can be fed to a digester when mixed with dung and chopped.",
        "biochar": f"{residue['type'].lower()} is a suitable dry feedstock for a pyrolysis kiln.",
        "livestock_feed": f"{residue['type'].lower()} is used as fodder where clean, dry and correctly stored.",
    }
    text = match.get(key, f"{residue['type'].lower()} is a suitable feedstock for this method.")
    if quantity:
        text += " Output is estimated from an assumed conversion ratio, not a measured result."
    return text


def farm_residue_rows(farm_id: int, db: Session) -> list[ResidueRecord]:
    return (
        db.query(ResidueRecord)
        .join(CropPlan, ResidueRecord.plan_id == CropPlan.id)
        .filter(CropPlan.farm_id == farm_id)
        .order_by(ResidueRecord.id)
        .all()
    )


def impact_report(db: Session, farm: Farm) -> dict:
    residues = farm_residue_rows(farm.id, db)
    plans = db.query(CropPlan).filter(CropPlan.farm_id == farm.id).all()

    total = sum(record.quantity_kg or 0 for record in residues)
    by_crop: dict[str, float] = {}
    by_method: dict[str, float] = {}
    organic_returned = 0.0
    processed = 0.0

    for record in residues:
        by_crop[record.crop] = by_crop.get(record.crop, 0.0) + (record.quantity_kg or 0)
        recommendation = (
            db.query(WasteRecommendation)
            .filter(WasteRecommendation.residue_id == record.id)
            .order_by(WasteRecommendation.id)
            .first()
        )
        if recommendation is None:
            continue
        processed += record.quantity_kg or 0
        by_method[recommendation.method] = by_method.get(recommendation.method, 0.0) + (
            recommendation.estimated_output_kg or 0
        )
        if recommendation.method != "livestock_feed":
            organic_returned += recommendation.estimated_output_kg or 0

    recycling = round(processed / total * 100, 1) if total else 0.0
    compost = by_method.get("compost", 0.0) + by_method.get("vermicompost", 0.0)
    nitrogen = round(compost * COMPOST_NITROGEN_SHARE, 1)

    return {
        "farm_id": farm.id,
        "farm_name": farm.name,
        "plans": len(plans),
        "residue_records": len(residues),
        "total_residue_kg": round(total, 1),
        "processed_residue_kg": round(processed, 1),
        "unused_residue_kg": round(total - processed, 1),
        "recycled_share_pct": recycling,
        "organic_returned_kg": round(organic_returned, 1),
        "outputs": [
            {
                "method": key,
                "label": catalog.METHODS[key]["label"],
                "output_label": catalog.METHODS[key]["output_label"],
                "kg": round(value, 1),
            }
            for key, value in sorted(by_method.items(), key=lambda item: -item[1])
            if value
        ],
        "by_crop": [
            {"crop": crop, "kg": round(kg, 1)} for crop, kg in sorted(by_crop.items(), key=lambda item: -item[1])
        ],
        "indicative_nitrogen_kg": nitrogen,
        "measured_values": {
            "residue_quantities": False,
            "conversion_outputs": False,
            "note": (
                "Residue quantities are what the user entered. Compost, biochar, mulch and "
                "digestate masses are estimates from assumed conversion ratios; no field "
                "measurement is stored. Nitrogen is an order-of-magnitude indicator from a "
                "0.6% N assumption, not a fertiliser recommendation."
            ),
        },
        "notes": [
            "Recycling percentage is the share of entered residue mass that has a processing method attached.",
            "Fertiliser savings are not claimed; a laboratory compost test is needed before replacing any purchased fertiliser.",
        ],
    }
