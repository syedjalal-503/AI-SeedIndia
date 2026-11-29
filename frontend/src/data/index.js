// Single entry point for the prototype datasets.
// Swap these imports for API calls when the JSON files are replaced by a database.
import varietiesFile from "@data/varieties.json";
import regionsFile from "@data/regions.json";
import pairingsFile from "@data/pairings.json";

export const DATASET_META = {
  ...varietiesFile.meta,
  regionMeta: regionsFile.meta,
};

export const VARIETIES = varietiesFile.varieties;
export const REGIONS = regionsFile.regions;
export const PAIRINGS = pairingsFile.pairings;
export const FLAGGED_VARIETY_IDS = new Set(varietiesFile.meta?.flagged_records || []);

export const CROPS = [...new Set(VARIETIES.map((v) => v.crop))].sort();

export const TRAIT_TYPES = [
  "drought",
  "flood",
  "salinity",
  "heat",
  "cold",
  "pest",
  "aroma",
  "nutrition",
];

export const TRAIT_LABELS = {
  drought: "Drought",
  flood: "Flood / submergence",
  salinity: "Salinity",
  heat: "Heat",
  cold: "Cold",
  pest: "Pest / disease",
  aroma: "Aroma",
  nutrition: "Nutrition",
  other: "Other",
};

export const TRAIT_SHORT = {
  drought: "Drought",
  flood: "Flood",
  salinity: "Salinity",
  heat: "Heat",
  cold: "Cold",
  pest: "Pest",
  aroma: "Aroma",
  nutrition: "Nutrition",
  other: "Other",
};

export const STRESS_TYPES = ["drought", "flood", "salinity", "heat", "cold", "pest"];
export const COMBINER_STRESS = ["drought", "flood", "salinity", "heat", "other"];
export const SEASONS = ["Kharif", "Rabi", "Summer"];

export const STRENGTHS = [
  "Field-trial verified",
  "Documented",
  "Farmer-reported",
  "Unverified",
];

export const REGION_MAP = Object.fromEntries(REGIONS.map((r) => [r.id, r]));
export const PAIRING_MAP = Object.fromEntries(PAIRINGS.map((p) => [p.id, p]));

export const VARIETY_MAP = Object.fromEntries(VARIETIES.map((v) => [v.id, v]));

export function getVariety(id) {
  return VARIETY_MAP[id] || null;
}

export function getRegion(id) {
  return REGION_MAP[id] || null;
}

/** All traits recorded for a variety of a given type (usually one). */
export function traitsOfType(variety, type) {
  return (variety.traits || []).filter((t) => t.type === type);
}

/** The evidence record attached to a specific trait claim. */
export function evidenceForTrait(variety, trait) {
  if (!trait || !trait.evidence_id) return null;
  return (variety.evidence || []).find((e) => e.id === trait.evidence_id) || null;
}

/** All evidence records that substantiate at least one trait claim. */
export function citedEvidence(variety) {
  const ids = new Set((variety.traits || []).map((t) => t.evidence_id).filter(Boolean));
  return (variety.evidence || []).filter((e) => ids.has(e.id));
}

export function regionOptions() {
  return REGIONS.map((r) => ({
    id: r.id,
    label: `${r.district}, ${r.state}`,
    state: r.state,
    district: r.district,
  }));
}

export function statesList() {
  return [...new Set(REGIONS.map((r) => r.state))].sort();
}
