"""AgriCycle — smart intercropping and agricultural waste management."""

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from app.database import get_db
from app.models import CropPlan, Farm, ResidueRecord, ReuseRecord, WasteRecommendation
from app.schemas import (
    CropPlanRequest,
    CropPlanResponse,
    FarmCreate,
    FarmOut,
    ImpactResponse,
    PlanOut,
    WasteAnalysisRequest,
    WasteAnalysisResponse,
    WasteRecordsRequest,
    WasteRecordsResponse,
)
from app.serializers import region_out
from app.services import agricycle_catalog as catalog, agricycle_engine, climate_service

router = APIRouter(prefix="/api/agricycle", tags=["agricycle"])

MAIN_AREA_SHARE = 0.75


def _farm(farm: Farm) -> FarmOut:
    return FarmOut(
        id=farm.id,
        name=farm.name,
        state=farm.state,
        district=farm.district,
        land_area_ha=farm.land_area_ha,
        soil_type=farm.soil_type,
        water_availability=farm.water_availability,
        season=farm.season,
        created_at=farm.created_at.isoformat() if farm.created_at else None,
    )


def _plan(plan: CropPlan) -> PlanOut:
    return PlanOut(
        id=plan.id,
        farm_id=plan.farm_id,
        main_crop=plan.main_crop,
        intercrop=plan.intercrop,
        area_ha=plan.area_ha,
        main_area_ha=plan.main_area_ha,
        intercrop_area_ha=plan.intercrop_area_ha,
        score=plan.score,
        band=plan.band,
        arrangement=plan.arrangement,
    )


def _get_farm(db: Session, farm_id: int) -> Farm:
    farm = db.query(Farm).filter(Farm.id == farm_id).first()
    if farm is None:
        raise HTTPException(status_code=404, detail="Farm profile not found.")
    return farm


def _get_plan(db: Session, plan_id: int) -> CropPlan:
    plan = db.query(CropPlan).filter(CropPlan.id == plan_id).first()
    if plan is None:
        raise HTTPException(status_code=404, detail="Crop plan not found.")
    return plan


def _region(db: Session, farm: Farm):
    return climate_service.find_region(db, farm.state, farm.district)


def _default_rows(plan: CropPlan) -> list[dict]:
    rows = []
    for crop_name in (plan.main_crop, plan.intercrop):
        crop = catalog.CROPS[crop_name]
        for residue in crop["residues"]:
            rows.append(
                {
                    "id": None,
                    "crop": crop_name,
                    "residue_type": residue["type"],
                    "quantity_kg": None,
                }
            )
    return rows


def _saved_rows(db: Session, plan: CropPlan) -> list[dict]:
    records = (
        db.query(ResidueRecord)
        .filter(ResidueRecord.plan_id == plan.id)
        .order_by(ResidueRecord.id)
        .all()
    )
    return [
        {
            "id": record.id,
            "crop": record.crop,
            "residue_type": record.residue_type,
            "quantity_kg": record.quantity_kg,
        }
        for record in records
    ] or _default_rows(plan)


def _flow(plan: CropPlan, residues: list[dict]) -> list[dict]:
    total = sum(item["quantity_kg"] or 0 for item in residues)
    # Direct reuse follows the recommended method: mulch and fodder need no
    # processing; compost, vermicompost, biochar and biogas do.
    direct = sum(
        item["quantity_kg"] or 0
        for item in residues
        if item["methods"] and item["methods"][0]["method"] in ("mulch", "livestock_feed")
    )

    inputs = sum(
        method["estimated_output_kg"] or 0
        for item in residues
        for method in item["methods"]
        if method["recommended"]
    )
    methods = sorted(
        {
            method["label"]
            for item in residues
            for method in item["methods"]
            if method["recommended"]
        }
    )
    return [
        {
            "stage": 1,
            "key": "cultivation",
            "title": "Crop cultivation",
            "value": f"{plan.main_crop} + {plan.intercrop}",
            "detail": f"{plan.area_ha or 0:g} ha planned, {plan.main_crop} as the main crop and {plan.intercrop} as the intercrop.",
        },
        {
            "stage": 2,
            "key": "residues",
            "title": "Residue generation",
            "value": f"{total:,.0f} kg" if total else "Enter quantities",
            "detail": f"{len(residues)} residue streams from the two crops.",
        },
        {
            "stage": 3,
            "key": "classification",
            "title": "Waste classification",
            "value": f"{total - direct:,.0f} kg process / {direct:,.0f} kg direct" if total else "Awaiting quantities",
            "detail": "Direct = the recommended method is mulch or fodder. The rest need composting, vermicomposting, biochar or biogas first.",
        },
        {
            "stage": 4,
            "key": "processing",
            "title": "Waste processing",
            "value": f"{len(methods)} method(s)" if methods else "No residue entered",
            "detail": ", ".join(methods) if methods else "Methods appear once residue quantities are recorded.",
        },
        {
            "stage": 5,
            "key": "recovery",
            "title": "Resource recovery",
            "value": f"{inputs:,.0f} kg" if total else "—",
            "detail": "Estimated output of the recommended method per residue, including fodder and digestate.",
        },
        {
            "stage": 6,
            "key": "reuse",
            "title": "Farm reuse",
            "value": "Organic amendment" if total else "—",
            "detail": "Compost, mulch and digestate return to the field; fodder goes to livestock.",
        },
    ]


def _analysis(db: Session, plan: CropPlan) -> dict:
    farm = _get_farm(db, plan.farm_id)
    rows = _saved_rows(db, plan)
    residues = agricycle_engine.analyse_residues(rows)
    return {
        "farm": _farm(farm),
        "plan": _plan(plan),
        "residues": residues,
        "circular_flow": _flow(plan, residues),
        "notes": [
            "Every crop residue listed comes from the two crops in this plan, based on typical residue composition.",
            "Residue quantities are what you enter. Compost, biochar and digestate masses are estimates from assumed conversion ratios, not measured values.",
            "Do not burn residue, feed mouldy material to livestock, or apply pesticide-treated residue to food crops.",
        ],
    }


@router.get("/options")
def options():
    """Crop, season, water and soil options for the planner form."""
    return {
        "crops": agricycle_engine.crop_options(),
        "seasons": catalog.SEASONS,
        "water_levels": catalog.WATER_LEVELS,
        "soils": catalog.SOIL_TYPES,
        "methods": [
            {
                "method": key,
                "label": value["label"],
                "output_label": value["output_label"],
                "duration": value["duration"],
            }
            for key, value in catalog.METHODS.items()
        ],
    }


@router.post("/farms", response_model=FarmOut, status_code=201)
def create_farm(payload: FarmCreate, db: Session = Depends(get_db)):
    if payload.water_availability not in catalog.WATER_LEVELS:
        raise HTTPException(status_code=400, detail="water_availability must be Low, Medium or High.")
    if payload.season not in catalog.SEASONS:
        raise HTTPException(status_code=400, detail="season must be Kharif, Rabi or Zaid.")

    farm = Farm(**payload.model_dump())
    db.add(farm)
    db.commit()
    db.refresh(farm)
    return _farm(farm)


@router.get("/farms", response_model=list[FarmOut])
def list_farms(db: Session = Depends(get_db)):
    return [_farm(farm) for farm in db.query(Farm).order_by(Farm.id.desc()).all()]


@router.get("/farms/{farm_id}", response_model=FarmOut)
def get_farm(farm_id: int, db: Session = Depends(get_db)):
    return _farm(_get_farm(db, farm_id))


@router.post("/crop-plan", response_model=CropPlanResponse)
def plan_crops(payload: CropPlanRequest, db: Session = Depends(get_db)):
    farm = _get_farm(db, payload.farm_id)
    region = _region(db, farm)

    if region is None:
        raise HTTPException(
            status_code=422,
            detail=(
                f"No climate and soil profile is recorded for {farm.district}, {farm.state}. "
                "Pick a district that exists in the climate dataset."
            ),
        )

    main_crop = payload.main_crop
    if not main_crop:
        in_season = [
            name
            for name, crop in sorted(catalog.CROPS.items())
            if any(season.lower() == farm.season.lower() for season in crop["seasons"])
        ]
        main_crop = in_season[0] if in_season else "Maize"
    if main_crop not in catalog.CROPS:
        raise HTTPException(status_code=400, detail=f"Unknown crop '{main_crop}'.")

    notes = [
        "Combinations are ranked with a transparent rule set: pairing mechanism 30, water fit 15, season 10, soil 15, residue synergy 15 and climate fit 15.",
        "Scores rank suitability of the pairing. They do not predict yield, income or fertiliser savings.",
    ]

    if payload.intercrop:
        if payload.intercrop not in catalog.CROPS:
            raise HTTPException(status_code=400, detail=f"Unknown crop '{payload.intercrop}'.")
        if payload.intercrop == main_crop:
            raise HTTPException(status_code=400, detail="The intercrop must differ from the main crop.")

        evaluation = agricycle_engine.evaluate_pair(main_crop, payload.intercrop, farm, region)
        area = float(farm.land_area_ha)
        plan = CropPlan(
            farm_id=farm.id,
            main_crop=main_crop,
            intercrop=payload.intercrop,
            area_ha=area,
            main_area_ha=round(area * MAIN_AREA_SHARE, 2),
            intercrop_area_ha=round(area * (1 - MAIN_AREA_SHARE), 2),
            score=evaluation["score"],
            band=evaluation["band"],
            arrangement=evaluation["arrangement"],
        )
        db.add(plan)
        db.commit()
        db.refresh(plan)
        return CropPlanResponse(
            farm=_farm(farm),
            region=region_out(region),
            plan=_plan(plan),
            combinations=agricycle_engine.rank_combinations(
                farm, region, main_crop, payload.intercrop
            ),
            notes=notes,
        )

    return CropPlanResponse(
        farm=_farm(farm),
        region=region_out(region),
        plan=None,
        combinations=agricycle_engine.rank_combinations(
            farm, region, main_crop, payload.intercrop
        ),
        notes=notes,
    )


@router.post("/waste-analysis", response_model=WasteAnalysisResponse)
def waste_analysis(payload: WasteAnalysisRequest, db: Session = Depends(get_db)):
    plan = _get_plan(db, payload.plan_id)
    return _analysis(db, plan)


@router.post("/waste-records", response_model=WasteRecordsResponse)
def save_waste_records(payload: WasteRecordsRequest, db: Session = Depends(get_db)):
    plan = _get_plan(db, payload.plan_id)

    valid_types = {
        (crop_name, residue["type"])
        for crop_name in (plan.main_crop, plan.intercrop)
        for residue in catalog.CROPS[crop_name]["residues"]
    }

    for record in payload.records:
        if (record.crop, record.residue_type) not in valid_types:
            raise HTTPException(
                status_code=400,
                detail=(
                    f"'{record.residue_type}' is not a recorded residue of {record.crop} "
                    "for this crop plan."
                ),
            )

    existing = db.query(ResidueRecord).filter(ResidueRecord.plan_id == plan.id).all()
    for residue in existing:
        db.query(WasteRecommendation).filter(
            WasteRecommendation.residue_id == residue.id
        ).delete()
        db.query(ReuseRecord).filter(ReuseRecord.residue_id == residue.id).delete()
        db.delete(residue)
    db.commit()

    saved = 0
    for record in payload.records:
        residue = ResidueRecord(
            plan_id=plan.id,
            crop=record.crop,
            residue_type=record.residue_type,
            quantity_kg=record.quantity_kg,
        )
        db.add(residue)
        db.flush()

        methods = agricycle_engine.analyse_residues(
            [
                {
                    "crop": record.crop,
                    "residue_type": record.residue_type,
                    "quantity_kg": record.quantity_kg,
                }
            ]
        )
        if not methods or not methods[0]["methods"]:
            continue
        best = methods[0]["methods"][0]
        db.add(
            WasteRecommendation(
                residue_id=residue.id,
                method=best["method"],
                label=best["label"],
                rationale=best["rationale"],
                output_label=best["output_label"],
                estimated_output_kg=best["estimated_output_kg"],
                duration=best["duration"],
            )
        )
        db.add(
            ReuseRecord(
                farm_id=plan.farm_id,
                residue_id=residue.id,
                use_label=f"{best['output_label']} via {best['label'].lower()}",
                quantity_kg=best["estimated_output_kg"] or record.quantity_kg,
                measured=0,
            )
        )
        saved += 1

    db.commit()
    result = _analysis(db, plan)
    result["saved_records"] = saved
    result["notes"].append(
        "Records saved. Estimated outputs are marked as estimates in the impact dashboard."
    )
    return result


@router.get("/recommendations/{farm_id}")
def farm_recommendations(farm_id: int, db: Session = Depends(get_db)):
    farm = _get_farm(db, farm_id)
    plans = (
        db.query(CropPlan)
        .filter(CropPlan.farm_id == farm.id)
        .order_by(CropPlan.id.desc())
        .all()
    )

    residues = []
    for plan in plans:
        rows = _saved_rows(db, plan) if _has_records(db, plan) else _default_rows(plan)
        for item in agricycle_engine.analyse_residues(rows):
            item["plan_id"] = plan.id
            residues.append(item)

    reuse = [
        {
            "id": record.id,
            "use_label": record.use_label,
            "quantity_kg": record.quantity_kg,
            "measured": bool(record.measured),
            "residue_id": record.residue_id,
        }
        for record in db.query(ReuseRecord)
        .filter(ReuseRecord.farm_id == farm.id)
        .order_by(ReuseRecord.id.desc())
        .all()
    ]

    return {
        "farm": _farm(farm),
        "plans": [_plan(plan) for plan in plans],
        "residues": residues,
        "reuse": reuse,
        "notes": [
            "Recommendations are rule-based and explain their rationale; missing crop or residue data is stated rather than filled in.",
            "Only methods listed for that residue in the AgriCycle catalogue are shown.",
        ],
    }


def _has_records(db: Session, plan: CropPlan) -> bool:
    return (
        db.query(ResidueRecord).filter(ResidueRecord.plan_id == plan.id).count() > 0
    )


@router.get("/impact/{farm_id}", response_model=ImpactResponse)
def farm_impact(farm_id: int, db: Session = Depends(get_db)):
    farm = _get_farm(db, farm_id)
    return agricycle_engine.impact_report(db, farm)
