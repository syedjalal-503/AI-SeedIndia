/**
 * AI-SeedIndia matching engine.
 *
 * Everything here is deliberately transparent: each recommendation exposes the
 * four score components, the evidence behind the matched trait, and the gaps.
 * All region climate values in the prototype are estimates, so no result is a
 * suitability guarantee.
 */
import {
  citedEvidence,
  evidenceForTrait,
  getRegion,
  traitsOfType,
  TRAIT_LABELS,
} from "../data/index.js";

const LEVEL_SCORE = { High: 1, Medium: 0.6, Low: 0.2, Unknown: 0 };
const STRENGTH_SCORE = {
  "Field-trial verified": 1,
  Documented: 0.75,
  "Farmer-reported": 0.45,
  Unverified: 0.15,
};
const RISK_ORDER = { Low: 0, Medium: 1, High: 2 };

/** Soil families used for the soil-match component. */
const SOIL_GROUP = {
  Alluvial: "alluvial",
  "Coastal alluvial": "coastal",
  "Deltaic clay": "clay",
  "Coastal saline": "saline",
  "Red loam": "red",
  "Red sandy": "sandy",
  Black: "black",
  Sandy: "sandy",
  "Brown loam": "hill",
  "Clay loam": "clay",
  Loam: "alluvial",
};

const SOIL_RELATED = {
  alluvial: ["coastal", "clay"],
  coastal: ["alluvial", "clay", "saline"],
  clay: ["alluvial", "coastal"],
  saline: ["coastal"],
  red: ["sandy"],
  sandy: ["red", "black"],
  black: ["clay", "sandy"],
  hill: [],
};

function clamp(value, min = 0, max = 1) {
  return Math.max(min, Math.min(max, value));
}

function riskIndex(level) {
  return RISK_ORDER[level] ?? 1;
}

function riskDistance(a, b) {
  return Math.abs(riskIndex(a) - riskIndex(b));
}

/** Adjust a region's profile with the user's "what if" sliders. */
export function applyWhatIf(region, whatIf = {}) {
  if (!region) return null;
  const tempDelta = Number(whatIf.tempDelta ?? 0);
  const rainPct = Number(whatIf.rainPct ?? 0);
  const salinity = Number(whatIf.salinity ?? 50);

  const salinityLevel = salinity < 34 ? "Low" : salinity < 67 ? "Medium" : "High";

  return {
    ...region,
    temp_min_c: Math.round(region.temp_min_c + tempDelta),
    temp_max_c: Math.round(region.temp_max_c + tempDelta),
    rainfall_mm: Math.round(region.rainfall_mm * (1 + rainPct / 100)),
    soil_salinity: salinityLevel,
    isWhatIf: Boolean(whatIf.active),
  };
}

function rainfallSimilarity(originRain, targetRain) {
  if (!originRain || !targetRain) return 0;
  const ratio = Math.abs(Math.log(targetRain / originRain)) / Math.log(3);
  return clamp(1 - ratio);
}

function temperatureSimilarity(origin, target) {
  const overlap = Math.max(
    0,
    Math.min(origin.temp_max_c, target.temp_max_c) -
      Math.max(origin.temp_min_c, target.temp_min_c),
  );
  const union =
    Math.max(origin.temp_max_c, target.temp_max_c) -
    Math.min(origin.temp_min_c, target.temp_min_c);
  const overlapScore = union > 0 ? overlap / union : 0;
  const originMid = (origin.temp_min_c + origin.temp_max_c) / 2;
  const targetMid = (target.temp_min_c + target.temp_max_c) / 2;
  const midpointScore = clamp(1 - Math.abs(originMid - targetMid) / 20);
  return overlapScore * 0.5 + midpointScore * 0.5;
}

function hazardSimilarity(origin, target) {
  const drought = clamp(1 - riskDistance(origin.drought_risk, target.drought_risk) / 2);
  const flood = clamp(1 - riskDistance(origin.flood_risk, target.flood_risk) / 2);
  const salinity = clamp(1 - riskDistance(origin.soil_salinity, target.soil_salinity) / 2);
  return (drought + flood + salinity) / 3;
}

function soilSimilarity(originSoil, targetSoil) {
  if (!originSoil || !targetSoil) return 0;
  if (originSoil === targetSoil) return 1;
  const a = SOIL_GROUP[originSoil] || "other";
  const b = SOIL_GROUP[targetSoil] || "other";
  if (a === b) return 0.8;
  if ((SOIL_RELATED[a] || []).includes(b)) return 0.5;
  return 0.15;
}

/** Similarity between the variety's origin climate and the target region. */
export function originClimateSimilarity(origin, target) {
  if (!origin || !target) {
    return { total: 0, rainfall: 0, temperature: 0, hazard: 0, soil: 0, origin: null };
  }
  const rainfall = rainfallSimilarity(origin.rainfall_mm, target.rainfall_mm);
  const temperature = temperatureSimilarity(origin, target);
  const hazard = hazardSimilarity(origin, target);
  const soil = soilSimilarity(origin.soil_type, target.soil_type);
  // Rainfall dominates because it drives the water regime; temperature, hazards
  // and soil refine it.
  const total = rainfall * 0.4 + temperature * 0.3 + hazard * 0.18 + soil * 0.12;
  return { total, rainfall, temperature, hazard, soil, origin };
}

/** Best-matching origin region for a variety (highest climate similarity). */
export function bestOrigin(variety, target) {
  const origins = (variety.origin_region_ids || [])
    .map(getRegion)
    .filter(Boolean);
  if (!origins.length) return originClimateSimilarity(null, target);
  let best = null;
  for (const origin of origins) {
    const sim = originClimateSimilarity(origin, target);
    if (!best || sim.total > best.total) best = sim;
  }
  return best;
}

/** Average evidence strength (0-1) over the variety's cited evidence. */
export function averageEvidenceStrength(variety) {
  const cited = citedEvidence(variety);
  if (!cited.length) return 0;
  return (
    cited.reduce((sum, e) => sum + (STRENGTH_SCORE[e.strength] ?? 0), 0) / cited.length
  );
}

/** Evidence confidence label shown in the "How sure are we?" meter. */
export function evidenceConfidence(variety, trait = null) {
  const cited = citedEvidence(variety);
  const documented = cited.filter((e) =>
    ["Field-trial verified", "Documented"].includes(e.strength),
  );
  const hasTrial = cited.some((e) => e.strength === "Field-trial verified");
  const matchedEvidence = trait ? evidenceForTrait(variety, trait) : null;
  const traitUnknown = trait && trait.level === "Unknown";

  if (!cited.length || traitUnknown) {
    return {
      level: "Low",
      score: 20,
      reason: traitUnknown
        ? "The stress tolerance for this variety is recorded as Unknown."
        : "No evidence record is attached to this variety.",
    };
  }
  if (hasTrial && documented.length >= 2) {
    return {
      level: "High",
      score: 88,
      reason: "Field-trial evidence with at least two documented sources.",
    };
  }
  if (documented.length >= 1 && trait && trait.level !== "Low") {
    return {
      level: "Medium",
      score: 62,
      reason: `A documented source supports the ${TRAIT_LABELS[trait.type] || trait.type} rating, but no field trial is attached.`,
    };
  }
  return {
    level: "Low",
    score: 32,
    reason: matchedEvidence
      ? `Only ${matchedEvidence.strength.toLowerCase()} evidence is attached.`
      : "Only weak or unverified evidence is attached.",
  };
}

/** Gap list for a variety, optionally focused on a stress trait. */
export function findGaps(variety, targetRegion = null, stress = null) {
  const gaps = [];
  const cited = citedEvidence(variety);
  const substantive = cited.filter((e) => e.source_type !== "Prototype placeholder");
  const trait = stress ? traitsOfType(variety, stress)[0] : null;

  if (stress && (!trait || trait.level === "Unknown")) {
    gaps.push({
      code: "missing-trait",
      label: `No ${TRAIT_LABELS[stress] || stress} tolerance rating is recorded (set to Unknown).`,
    });
  }
  if (!cited.some((e) => e.strength === "Field-trial verified")) {
    gaps.push({
      code: "no-trial",
      label: "No field trial is attached to this record.",
    });
  }
  if (targetRegion && (targetRegion.source_type === "Estimate" || targetRegion.isWhatIf)) {
    gaps.push({
      code: "estimated-climate",
      label: targetRegion.isWhatIf
        ? "Target climate values are adjusted by the what-if sliders (Estimate)."
        : "Rainfall, temperature and soil values for the target region are estimates (IMD/NBSS&LUP data not attached).",
    });
  } else if (!targetRegion) {
    const origins = (variety.origin_region_ids || []).map(getRegion).filter(Boolean);
    if (origins.length && origins.every((r) => r.source_type === "Estimate")) {
      gaps.push({
        code: "estimated-origin-climate",
        label: "Origin climate values are estimates (IMD/NBSS&LUP data not attached).",
      });
    }
  }
  if (substantive.length < 2) {
    gaps.push({
      code: "single-source",
      label:
        substantive.length === 1
          ? "Only one substantive source is attached."
          : "No substantive source is attached yet; the trait note is a prototype placeholder.",
    });
  }
  if (trait && trait.evidence_id) {
    const ev = evidenceForTrait(variety, trait);
    if (ev && ["Unverified", "Farmer-reported"].includes(ev.strength)) {
      gaps.push({
        code: "weak-trait-evidence",
        label: `The ${TRAIT_LABELS[stress] || stress} claim is ${ev.strength.toLowerCase()}.`,
      });
    }
  }
  if (!(variety.origin_region_ids || []).length) {
    gaps.push({
      code: "no-origin",
      label: "The origin location is not recorded, so climate similarity cannot be checked.",
    });
  }
  return gaps;
}

/**
 * Score one variety against a target region and stress.
 * Components: trait 40, origin climate 25, soil 15, evidence 20 = 100.
 */
export function scoreVariety(variety, targetRegion, stress) {
  const trait = traitsOfType(variety, stress)[0] || null;
  const traitPoints = Math.round((LEVEL_SCORE[trait?.level] ?? 0) * 40);

  const origin = bestOrigin(variety, targetRegion);
  const climatePoints = Math.round(origin.total * 25);

  const soilPoints = Math.round(soilSimilarity(origin.origin?.soil_type, targetRegion.soil_type) * 15);

  const matchedEvidence = trait ? evidenceForTrait(variety, trait) : null;
  const traitStrength = matchedEvidence
    ? STRENGTH_SCORE[matchedEvidence.strength] ?? 0
    : 0;
  const avgStrength = averageEvidenceStrength(variety);
  const evidencePoints = Math.round((traitStrength * 0.65 + avgStrength * 0.35) * 20);

  const total = traitPoints + climatePoints + soilPoints + evidencePoints;
  const confidence = evidenceConfidence(variety, trait);

  return {
    variety,
    score: total,
    traitPoints,
    climatePoints,
    soilPoints,
    evidencePoints,
    trait,
    origin: origin.origin,
    climateDetail: origin,
    confidence,
    gaps: findGaps(variety, targetRegion, stress),
    matchedEvidence,
    isEstimate:
      targetRegion.source_type === "Estimate" ||
      Boolean(targetRegion.isWhatIf) ||
      Boolean(origin.origin?.source_type === "Estimate"),
  };
}

/**
 * Rank varieties for a region + stress + crop.
 * Unknown crop ("All") includes every crop but labels results by crop.
 */
export function rankVarieties(varieties, targetRegion, stress, crop, whatIf = null) {
  if (!targetRegion || !stress) return [];
  const region = whatIf ? applyWhatIf(targetRegion, whatIf) : targetRegion;

  return varieties
    .filter((v) => !crop || crop === "All" || v.crop === crop)
    .map((v) => scoreVariety(v, region, stress))
    .sort((a, b) => b.score - a.score);
}

/** Aggregate counts used by the dashboard charts. */
export function datasetSummary(varieties) {
  const traitCounts = {};
  const stateCounts = {};
  let verified = 0;
  let unverified = 0;
  let withUnknownStress = 0;

  for (const v of varieties) {
    for (const t of v.traits || []) {
      if (t.type === "aroma" || t.type === "nutrition") continue;
      traitCounts[t.type] = (traitCounts[t.type] || 0) + 1;
    }
    for (const s of v.states || []) stateCounts[s] = (stateCounts[s] || 0) + 1;

    const hasDocumented = (v.evidence || []).some((e) =>
      ["Documented", "Field-trial verified"].includes(e.strength),
    );
    if (hasDocumented) verified += 1;
    else unverified += 1;

    const stressTraits = (v.traits || []).filter((t) =>
      ["drought", "flood", "salinity", "heat", "cold", "pest"].includes(t.type),
    );
    if (!stressTraits.length || stressTraits.every((t) => t.level === "Unknown")) {
      withUnknownStress += 1;
    }
  }

  return { traitCounts, stateCounts, verified, unverified, withUnknownStress };
}

/** True when no usable stress rating exists for the variety. */
export function hasNoStressRating(variety) {
  if (!variety) return true;
  if (variety.stress_data_status === "No usable stress rating") return true;
  const stressTraits = (variety.traits || []).filter((t) =>
    ["drought", "flood", "salinity", "heat", "cold", "pest"].includes(t.type),
  );
  return !stressTraits.length || stressTraits.every((t) => t.level === "Unknown");
}

/**
 * Data-gap leaderboard: which crops, traits and states have the weakest
 * evidence in the register. A group's score is 60% documented-source share and
 * 40% usable-stress-rating share, so it rewards evidence rather than volume.
 */
export function gapLeaderboard(varieties) {
  const groups = { crop: new Map(), trait: new Map(), state: new Map() };

  function bucket(kind, key) {
    if (!groups[kind].has(key)) {
      groups[kind].set(key, { name: key, total: 0, documented: 0, stressRated: 0, fieldTrial: 0 });
    }
    return groups[kind].get(key);
  }

  for (const variety of varieties) {
    const documented = (variety.evidence || []).some((e) =>
      ["Documented", "Field-trial verified"].includes(e.strength),
    );
    const fieldTrial = (variety.evidence || []).some(
      (e) => e.strength === "Field-trial verified",
    );
    const rated = !hasNoStressRating(variety);

    const crop = bucket("crop", variety.crop);
    crop.total += 1;
    if (documented) crop.documented += 1;
    if (rated) crop.stressRated += 1;
    if (fieldTrial) crop.fieldTrial += 1;

    const stressTraits = (variety.traits || []).filter((t) =>
      ["drought", "flood", "salinity", "heat", "cold", "pest"].includes(t.type),
    );
    const traitKeys = new Set(stressTraits.map((t) => t.type));
    for (const trait of traitKeys) {
      const row = bucket("trait", TRAIT_LABELS[trait] || trait);
      row.total += 1;
      if (documented) row.documented += 1;
      if (rated) row.stressRated += 1;
      if (fieldTrial) row.fieldTrial += 1;
    }

    for (const state of new Set(variety.states || [])) {
      const row = bucket("state", state);
      row.total += 1;
      if (documented) row.documented += 1;
      if (rated) row.stressRated += 1;
      if (fieldTrial) row.fieldTrial += 1;
    }
  }

  const shape = (map) =>
    [...map.values()]
      .map((row) => {
        const documentedPct = row.total ? Math.round((row.documented / row.total) * 100) : 0;
        const ratedPct = row.total ? Math.round((row.stressRated / row.total) * 100) : 0;
        return {
          ...row,
          documentedPct,
          ratedPct,
          evidenceScore: Math.round(documentedPct * 0.6 + ratedPct * 0.4),
        };
      })
      .sort((a, b) => a.evidenceScore - b.evidenceScore || b.total - a.total);

  return {
    crops: shape(groups.crop),
    traits: shape(groups.trait),
    states: shape(groups.state),
  };
}

/** Format a score component for the UI. */
export function scoreLabel(key) {
  const labels = {
    traitPoints: "Stress trait match",
    climatePoints: "Origin climate similarity",
    soilPoints: "Soil match",
    evidencePoints: "Evidence strength",
  };
  return labels[key] || key;
}

export { LEVEL_SCORE, STRENGTH_SCORE, soilSimilarity };
