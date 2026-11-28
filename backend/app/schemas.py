"""Pydantic schemas exposed by the AI-SeedIndia API."""

from typing import Optional

from pydantic import BaseModel, Field


class TraitProfile(BaseModel):
    drought: str
    flood: str
    salinity: str
    heat: str


class EvidenceDetail(BaseModel):
    source: Optional[str] = None
    type: str = "unrecorded"
    year: Optional[int] = None
    confidence: int = 0
    level: str = "none"


class SeedBase(BaseModel):
    id: int
    name: str
    local_name: Optional[str] = None
    crop: str
    category: Optional[str] = None
    state: Optional[str] = None
    district: Optional[str] = None
    agro_climatic_zone: Optional[str] = None
    season: Optional[str] = None
    duration_days: Optional[int] = None
    grain_type: Optional[str] = None
    description: Optional[str] = None
    traits: TraitProfile
    soil_types: list[str] = Field(default_factory=list)


class SeedDetail(SeedBase):
    evidence: EvidenceDetail


class RegionBase(BaseModel):
    id: int
    state: str
    district: str
    latitude: Optional[float] = None
    longitude: Optional[float] = None
    agro_climatic_zone: Optional[str] = None
    climate_zone: Optional[str] = None
    annual_rainfall_mm: Optional[int] = None
    rainy_days: Optional[int] = None
    avg_temp_c: Optional[float] = None
    max_temp_c: Optional[float] = None
    rainfall_variability_pct: Optional[int] = None
    drought_months: Optional[int] = None
    primary_stress: Optional[str] = None
    secondary_stress: Optional[str] = None
    soil_type: Optional[str] = None
    soil_order: Optional[str] = None
    ph_min: Optional[float] = None
    ph_max: Optional[float] = None
    organic_carbon_pct: Optional[float] = None
    texture: Optional[str] = None
    water_holding_capacity: Optional[str] = None
    drainage: Optional[str] = None


class SeedSummary(BaseModel):
    id: int
    name: str
    crop: str
    state: Optional[str] = None
    traits: TraitProfile
    evidence_confidence: int


class RecommendationRequest(BaseModel):
    state: str = Field(..., examples=["Telangana"])
    district: Optional[str] = Field(default=None, examples=["Mahabubnagar"])
    crop: Optional[str] = Field(default=None, examples=["Rice"])
    stress: Optional[str] = Field(default=None, examples=["Drought"])
    soil_type: Optional[str] = Field(default=None, examples=["Red Soil"])
    limit: int = Field(default=5, ge=1, le=20)


class ScoreBreakdown(BaseModel):
    stress: float
    soil: float
    zone: float
    rainfall: float
    evidence: float
    total: float
    max_total: float = 100.0


class RecommendationItem(BaseModel):
    seed: SeedDetail
    score: float
    band: str
    breakdown: ScoreBreakdown
    reasons: list[str]
    gaps: list[str]
    evidence: EvidenceDetail


class RecommendationResponse(BaseModel):
    request: RecommendationRequest
    region: Optional[RegionBase] = None
    results: list[RecommendationItem]
    notes: list[str]


class StatsResponse(BaseModel):
    seed_varieties: int
    crops: int
    states: int
    regions: int
    documented_traits: int
    verified_records: int
    average_evidence_confidence: int
    stress_coverage: dict[str, int]


class GapBucket(BaseModel):
    label: str
    seeds: int
    unknown_trait_share: float
    average_confidence: int


class GapResponse(BaseModel):
    total_seeds: int
    traits_unknown_share: float
    low_evidence_share: float
    by_crop: list[GapBucket]
    by_state: list[GapBucket]
    by_stress: list[GapBucket]
    actions: list[str]


class AssistantMessage(BaseModel):
    role: str
    content: str


class AssistantRequest(BaseModel):
    question: str = Field(..., min_length=2, max_length=500)
    state: Optional[str] = None
    crop: Optional[str] = None


class AssistantResponse(BaseModel):
    answer: str
    sources: list[str]
    seeds: list[SeedSummary]
    follow_ups: list[str]


# ---------------------------------------------------------------------------
# AgriCycle — intercropping and agricultural waste management
# ---------------------------------------------------------------------------


class FarmCreate(BaseModel):
    name: str = Field(..., min_length=2, max_length=120)
    state: str
    district: str
    land_area_ha: float = Field(..., gt=0, le=5000)
    soil_type: Optional[str] = None
    water_availability: str = Field(default="Medium")
    season: str = Field(default="Kharif")


class FarmOut(FarmCreate):
    id: int
    created_at: Optional[str] = None


class CropPlanRequest(BaseModel):
    farm_id: int
    main_crop: Optional[str] = Field(default=None, examples=["Maize"])
    intercrop: Optional[str] = Field(default=None, examples=["Cowpea"])


class PlanOut(BaseModel):
    id: int
    farm_id: int
    main_crop: str
    intercrop: str
    area_ha: Optional[float] = None
    main_area_ha: Optional[float] = None
    intercrop_area_ha: Optional[float] = None
    score: Optional[float] = None
    band: Optional[str] = None
    arrangement: Optional[str] = None


class CombinationOut(BaseModel):
    main_crop: str
    intercrop: str
    score: float
    band: str
    breakdown: dict[str, float]
    arrangement: Optional[str] = None
    mechanism: Optional[str] = None
    reasons: list[str]
    risks: list[str]
    gaps: list[str]
    residue_preview: list[dict]


class CropPlanResponse(BaseModel):
    farm: FarmOut
    region: Optional[RegionBase] = None
    plan: Optional[PlanOut] = None
    combinations: list[CombinationOut]
    notes: list[str]


class WasteMethodOut(BaseModel):
    method: str
    label: str
    recommended: bool
    rationale: str
    output_label: str
    estimated_output_kg: Optional[float] = None
    duration: str
    requirements: list[str]
    benefits: list[str]
    safety: list[str]
    evidence: str


class ResidueOut(BaseModel):
    id: Optional[int] = None
    crop: str
    residue_type: str
    quantity_kg: Optional[float] = None
    share_pct: int
    note: str
    direct_reuse: bool
    methods: list[WasteMethodOut]


class WasteAnalysisRequest(BaseModel):
    plan_id: int


class WasteRecordItem(BaseModel):
    crop: str
    residue_type: str
    quantity_kg: float = Field(..., ge=0, le=1_000_000)


class WasteRecordsRequest(BaseModel):
    plan_id: int
    records: list[WasteRecordItem] = Field(..., min_length=1)


class WasteAnalysisResponse(BaseModel):
    farm: FarmOut
    plan: PlanOut
    residues: list[ResidueOut]
    circular_flow: list[dict]
    notes: list[str]


class WasteRecordsResponse(WasteAnalysisResponse):
    saved_records: int


class WasteOutputOut(BaseModel):
    method: str
    label: str
    output_label: str
    kg: float


class ImpactResponse(BaseModel):
    farm_id: int
    farm_name: str
    plans: int
    residue_records: int
    total_residue_kg: float
    processed_residue_kg: float
    unused_residue_kg: float
    recycled_share_pct: float
    organic_returned_kg: float
    outputs: list[WasteOutputOut]
    by_crop: list[dict]
    indicative_nitrogen_kg: float
    measured_values: dict
    notes: list[str]
