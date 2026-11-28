/**
 * Builds the minimal data context sent to Groq.
 * Only fields from the prototype datasets are included: no yields, no sources
 * invented on the client, no claims from outside the JSON files.
 */
import { citedEvidence, getRegion, traitsOfType } from "../data/index.js";

function compactEvidence(variety) {
  return citedEvidence(variety).map((e) => ({
    source_name: e.source_name,
    source_type: e.source_type,
    citation: e.citation,
    year: e.year,
    strength: e.strength,
  }));
}

export function varietyContext(variety, region = null, extra = {}) {
  if (!variety) return {};
  return {
    kind: "variety",
    variety: {
      id: variety.id,
      name: variety.name,
      crop: variety.crop,
      local_names: variety.local_names,
      states: variety.states,
      districts: variety.districts,
      description: variety.description,
      status: variety.status,
      traits: variety.traits,
      evidence: compactEvidence(variety),
    },
    origin_regions: (variety.origin_region_ids || []).map(getRegion).filter(Boolean),
    target_region: region,
    note: "Trait levels are prototype data. Unknown means not recorded.",
    ...extra,
  };
}

export function regionContext(region, varieties = [], stress = null) {
  if (!region) return {};
  return {
    kind: "region",
    region,
    requested_stress: stress,
    candidate_varieties: varieties.slice(0, 8).map((v) => ({
      name: v.name,
      crop: v.crop,
      status: v.status,
      traits: v.traits,
      evidence_strength: citedEvidence(v).map((e) => e.strength),
    })),
    note: "Region climate values are estimates for prototype demonstration.",
  };
}

export function comparisonContext(scored = [], region = null, stress = null) {
  return {
    kind: "recommendation",
    target_region: region,
    stress,
    ranked: scored.slice(0, 6).map((s) => ({
      name: s.variety.name,
      crop: s.variety.crop,
      score: s.score,
      score_breakdown: {
        stress_trait: s.traitPoints,
        origin_climate: s.climatePoints,
        soil: s.soilPoints,
        evidence: s.evidencePoints,
      },
      matched_trait: s.trait,
      confidence: s.confidence.level,
      gaps: s.gaps.map((g) => g.label),
      evidence: compactEvidence(s.variety),
      origin_region: s.origin
        ? `${s.origin.district}, ${s.origin.state}`
        : null,
    })),
    note: "Scores and region values are estimates; the gap list must be repeated in any advice.",
  };
}

export function crossContext(a, b, outcome, goal) {
  return {
    kind: "cross",
    parentA: a,
    parentB: b,
    breederGoal: goal,
    storedOutcome: outcome,
    note: "Outcome is generated from trait lists stored in the prototype, not from a trial.",
  };
}

export function traitsFor(variety, type) {
  return traitsOfType(variety, type);
}
