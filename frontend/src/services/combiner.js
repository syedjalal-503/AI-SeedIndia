/**
 * Seed Combiner engine.
 *
 * Mode A ranks every same-crop pair in the register. Mode B only returns
 * companion-crop pairings that have a source in data/pairings.json.
 *
 * Nothing here predicts inheritance or yield. The output is a ranked research
 * lead with a visible score, evidence and gaps.
 */
import {
  PAIRINGS,
  TRAIT_LABELS,
  VARIETIES,
  citedEvidence,
  getRegion,
  traitsOfType,
} from "../data/index.js";
import {
  STRENGTH_SCORE,
  averageEvidenceStrength,
  bestOrigin,
  findGaps,
} from "./scoring.js";
import { CROSS_MATRIX, PARENTS } from "./crossMatrix.js";

const WANTED_TRAITS = ["drought", "flood", "salinity", "heat", "cold", "pest"];
const LEVEL_VALUE = { High: 1, Medium: 0.65, Low: 0.3, Unknown: 0 };
const STRENGTH_ORDER = {
  "Field-trial verified": 4,
  Documented: 3,
  "Farmer-reported": 2,
  Unverified: 1,
};

function clamp(value, min = 0, max = 1) {
  return Math.max(min, Math.min(max, value));
}

function mean(values) {
  if (!values.length) return 0;
  return values.reduce((sum, value) => sum + value, 0) / values.length;
}

export function traitFor(variety, type) {
  return traitsOfType(variety, type)[0] || null;
}

function evidenceFor(variety, trait) {
  if (!trait?.evidence_id) return null;
  return (variety.evidence || []).find((e) => e.id === trait.evidence_id) || null;
}

function uniqueEvidence(varieties) {
  const seen = new Set();
  const rows = [];
  for (const variety of varieties) {
    for (const evidence of citedEvidence(variety)) {
      const key = `${evidence.source_name}|${evidence.year || ""}|${evidence.strength}`;
      if (seen.has(key)) continue;
      seen.add(key);
      rows.push({ ...evidence, parent: variety.name });
    }
  }
  return rows.sort(
    (a, b) => (STRENGTH_ORDER[b.strength] || 0) - (STRENGTH_ORDER[a.strength] || 0),
  );
}

function normalizeWanted(wanted, stress) {
  const clean = (wanted || []).filter((type) => WANTED_TRAITS.includes(type));
  if (clean.length) return [...new Set(clean)];
  return stress && stress !== "other" && WANTED_TRAITS.includes(stress) ? [stress] : [];
}

function coverageRow(a, b, type) {
  const aTrait = traitFor(a, type);
  const bTrait = traitFor(b, type);
  const aLevel = aTrait?.level || "Unknown";
  const bLevel = bTrait?.level || "Unknown";
  const aValue = LEVEL_VALUE[aLevel] ?? 0;
  const bValue = LEVEL_VALUE[bLevel] ?? 0;
  const bestLevel = aValue >= bValue ? aLevel : bLevel;
  const bestValue = Math.max(aValue, bValue);
  const contributors = [];
  if (aValue > 0) contributors.push(a.name);
  if (bValue > 0 && bValue === aValue) contributors.push(b.name);
  else if (bValue > aValue) contributors.push(b.name);

  let complement = 0;
  if (aValue > 0 && bValue === 0) complement = 1;
  else if (bValue > 0 && aValue === 0) complement = 1;
  else if (aValue > 0 && bValue > 0) complement = aLevel === bLevel ? 0.4 : 0.85;

  return {
    type,
    label: TRAIT_LABELS[type] || type,
    aLevel,
    bLevel,
    bestLevel,
    covered: bestValue > 0,
    contributors,
    complement,
  };
}

function pairConfidence(rows, coverageRatio, a, b, evidence) {
  const documented = evidence.filter((e) =>
    ["Documented", "Field-trial verified"].includes(e.strength),
  ).length;
  const trials = evidence.filter((e) => e.strength === "Field-trial verified").length;
  if (trials >= 2 && coverageRatio >= 0.75) {
    return {
      level: "High",
      score: 86,
      reason: "Field-trial evidence covers most requested traits for both parents.",
    };
  }
  if (documented >= 2 && coverageRatio >= 0.5) {
    return {
      level: "Medium",
      score: 58,
      reason: "Both parents have documented sources and at least half the requested traits are recorded, but no cross trial is attached.",
    };
  }
  const known = rows.filter((row) => row.covered).length;
  return {
    level: "Low",
    score: known ? 34 : 20,
    reason: known
      ? "Only partial trait records and no cross trial back this pair; treat it as a lead."
      : `No usable record for the requested traits${a || b ? "" : " yet"}.`,
  };
}

function buildRisks(a, b, rows, region, stored) {
  const risks = [];
  if (rows.some((row) => !row.covered)) {
    risks.push(
      `Missing trait evidence: ${rows
        .filter((row) => !row.covered)
        .map((row) => row.label.toLowerCase())
        .join(", ")} is not recorded in either parent.`,
    );
  }
  if (rows.length && rows.every((row) => row.complement < 0.5)) {
    risks.push("Low complementarity: both parents tend to carry the same trait, so the cross adds little.");
  }
  const states = new Set([a.states?.[0], b.states?.[0]].filter(Boolean));
  if (states.size > 1) {
    risks.push(
      `Parents come from different states (${[...states].join(" and ")}). Flowering time and photoperiod may not overlap.`,
    );
  }
  if (region && !(a.origin_region_ids || []).some((id) => getRegion(id)?.state === region.state)) {
    risks.push(`${a.name} has no recorded origin in ${region.state}; the climate match is an extrapolation.`);
  }
  if (region && !(b.origin_region_ids || []).some((id) => getRegion(id)?.state === region.state)) {
    risks.push(`${b.name} has no recorded origin in ${region.state}; the climate match is an extrapolation.`);
  }
  if (!stored) {
    risks.push("No stored cross outcome exists for this pair; the combination is derived from trait records only.");
  }
  if ((a.evidence || []).every((e) => e.strength !== "Field-trial verified")) {
    risks.push(`${a.name} has no field-trial verification.`);
  }
  if ((b.evidence || []).every((e) => e.strength !== "Field-trial verified")) {
    risks.push(`${b.name} has no field-trial verification.`);
  }
  return risks;
}

function buildGaps(a, b, rows, region, stored) {
  const gaps = [...findGaps(a, region, null), ...findGaps(b, region, null)];
  const seen = new Set(gaps.map((gap) => gap.label));
  const add = (code, label) => {
    if (!seen.has(label)) {
      gaps.push({ code, label });
      seen.add(label);
    }
  };

  for (const row of rows) {
    if (!row.covered) {
      add("missing-wanted-trait", `Neither parent has a recorded ${row.label.toLowerCase()} rating.`);
    } else if (row.aLevel === "Unknown" || row.bLevel === "Unknown") {
      add(
        "one-sided-trait",
        `${row.label} comes from one parent only; the other parent's rating is Unknown.`,
      );
    }
  }
  if (!stored) add("no-cross-record", "No stored cross outcome or trial is attached to this pair.");
  add("no-inheritance", "No inheritance, combining-ability or yield data is attached.");
  if (region?.source_type === "Estimate") {
    add("estimated-target-climate", "The target region's climate values are estimates, not IMD station records.");
  }
  return gaps;
}

function buildNextStep(a, b, region, rows) {
  const missing = rows.filter((row) => !row.covered).map((row) => row.label.toLowerCase());
  if (missing.length) {
    return `First record ${missing.join(", ")} for ${a.name} and ${b.name}, then verify the cross in a trial plot at an ICAR institute or state agricultural university in ${region?.state || "the target state"}.`;
  }
  return `Verify this pair in a small trial plot at an ICAR institute or state agricultural university in ${region?.state || "the target state"}; record flowering time, the requested traits and a local check variety.`;
}

function scorePair(a, b, region, stress, wanted, stored) {
  const rows = wanted.map((type) => coverageRow(a, b, type));
  const coverage = rows.length ? mean(rows.map((row) => LEVEL_VALUE[row.bestLevel] ?? 0)) : 0;
  const complement = rows.length ? mean(rows.map((row) => row.complement)) : 0;

  const aOrigin = bestOrigin(a, region);
  const bOrigin = bestOrigin(b, region);
  const climate = mean([aOrigin.total, bOrigin.total]);
  const soil = mean([aOrigin.soil, bOrigin.soil]);

  const matchedEvidence = rows
    .flatMap((row) => [evidenceFor(a, traitFor(a, row.type)), evidenceFor(b, traitFor(b, row.type))])
    .filter(Boolean);
  const matchedStrength = matchedEvidence.length
    ? mean(matchedEvidence.map((e) => STRENGTH_SCORE[e.strength] ?? 0))
    : 0;
  const avgStrength = mean([averageEvidenceStrength(a), averageEvidenceStrength(b)]);
  const evidenceStrength = matchedStrength * 0.7 + avgStrength * 0.3;

  const points = {
    coverage: Math.round(clamp(coverage) * 35),
    complement: Math.round(clamp(complement) * 20),
    climate: Math.round(clamp(climate) * 25),
    soil: Math.round(clamp(soil) * 10),
    evidence: Math.round(clamp(evidenceStrength) * 10),
  };
  const score = Object.values(points).reduce((sum, value) => sum + value, 0);
  const evidence = uniqueEvidence([a, b]);
  const confidence = pairConfidence(rows, coverage, a, b, evidence);

  return {
    id: `${a.id}-${b.id}`,
    a,
    b,
    crop: a.crop,
    score,
    points,
    rows,
    wanted,
    region,
    stress,
    stored,
    evidence,
    gaps: buildGaps(a, b, rows, region, stored),
    risks: buildRisks(a, b, rows, region, stored),
    confidence,
    regionClimate: { a: aOrigin, b: bOrigin },
    expectedBenefit: rows.length
      ? rows
          .filter((row) => row.covered)
          .map((row) => `${row.label} (${row.bestLevel}) from ${row.contributors.join(" + ")}`)
      : ["No trait targets selected, so only climate and evidence are scored."],
    nextStep: buildNextStep(a, b, region, rows),
    isEstimate: true,
  };
}

/** Rank all same-crop pairs for a target region and wanted traits. */
export function rankPairs({ crop, region, stress, wanted }) {
  if (!crop || !region) return [];
  const targets = normalizeWanted(wanted, stress);
  const candidates = VARIETIES.filter((v) => v.crop === crop);
  const pairs = [];

  for (let i = 0; i < candidates.length; i += 1) {
    for (let j = i + 1; j < candidates.length; j += 1) {
      const a = candidates[i];
      const b = candidates[j];
      const stored =
        CROSS_MATRIX[a.id] && CROSS_MATRIX[a.id][b.id]
          ? CROSS_MATRIX[a.id][b.id]
          : null;
      pairs.push(scorePair(a, b, region, stress, targets, stored));
    }
  }

  return pairs.sort((x, y) => y.score - x.score || y.evidence.length - x.evidence.length);
}

export function scorePairByIds(a, b, { region, stress, wanted }) {
  if (!a || !b) return null;
  const stored = CROSS_MATRIX[a.id]?.[b.id] || null;
  return scorePair(a, b, region, stress, normalizeWanted(wanted, stress), stored);
}

/** Crop-level pairings with a source, filtered by state, season, crop and stress. */
export function pairingOptions({ region, season, soil, stress, primaryCrop }) {
  if (!region || !primaryCrop || !season) return [];

  return PAIRINGS.filter((pairing) => {
    if (pairing.primary_crop !== primaryCrop) return false;
    if (!pairing.seasons.includes(season)) return false;
    if (pairing.states?.length && !pairing.states.includes(region.state)) return false;
    if (stress && stress !== "other" && pairing.stress?.length && !pairing.stress.includes(stress)) {
      return false;
    }
    return true;
  }).map((pairing) => {
    const target = { ...region, soil_type: soil || region.soil_type };
    const cropResults = (crop) => {
      const rows = [];
      for (const variety of VARIETIES.filter((v) => v.crop === crop)) {
        // Local import of rankVarieties would create a cycle; score directly by
        // reusing the same climate/soil/evidence logic through bestOrigin.
        const origin = bestOrigin(variety, target);
        const trait = traitFor(variety, stress === "other" ? "" : stress);
        const levelPoints = trait ? (LEVEL_VALUE[trait.level] ?? 0) * 40 : 0;
        const climatePoints = origin.total * 25;
        const soilPoints = origin.soil * 15;
        const evidencePoints = averageEvidenceStrength(variety) * 20;
        rows.push({
          variety,
          score: Math.round(levelPoints + climatePoints + soilPoints + evidencePoints),
          trait,
          origin,
        });
      }
      return rows.sort((x, y) => y.score - x.score).slice(0, 3);
    };

    const primaryVarieties = cropResults(pairing.primary_crop);
    const companionVarieties = cropResults(pairing.companion_crop);
    const soilMatches = (pairing.soils || []).includes(target.soil_type);
    const stateMatches = !pairing.states?.length || pairing.states.includes(region.state);
    const strength = pairing.source?.strength || "Documented";

    const gaps = [
      {
        code: "crop-level-only",
        label: "The source supports the crop pairing, not these specific varieties in this district.",
      },
      {
        code: "no-pairing-trial",
        label: "No field trial of this pairing at the selected location is attached.",
      },
      {
        code: "estimated-climate",
        label: "Target rainfall, temperature and soil values are estimates.",
      },
    ];
    if (!soilMatches) {
      gaps.push({
        code: "soil-mismatch",
        label: `The selected soil (${target.soil_type}) differs from the soils in the documented study (${(pairing.soils || []).join(", ") || "not recorded"}).`,
      });
    }
    if (!pairing.source?.year) {
      gaps.push({ code: "no-year", label: "The source year is not recorded." });
    }
    if (["Unverified", "Farmer-reported"].includes(strength)) {
      gaps.push({ code: "weak-source", label: `Pairing evidence is ${strength.toLowerCase()}.` });
    }

    const confidence =
      strength === "Documented" && soilMatches && stateMatches
        ? {
            level: "Medium",
            score: 55,
            reason: "A documented source supports the crop pairing and the state and soil broadly match, but no local or variety-level trial is attached.",
          }
        : {
            level: "Low",
            score: 30,
            reason: "The pairing has a source, but soil, location or variety-level evidence does not fully match this selection.",
          };

    return {
      pairing,
      region: target,
      season,
      stress,
      primaryCrop,
      primaryVarieties,
      companionVarieties,
      confidence,
      gaps,
      evidence: pairing.source ? [pairing.source] : [],
      risks: [pairing.risk].filter(Boolean),
      nextStep: `Check the row ratio and sowing window with an ICAR institute or state agricultural university in ${region.state}; then test the pairing on a small plot with the local check crop.`,
      isEstimate: true,
    };
  }).sort((a, b) => {
    const soilA = a.region.soil_type === a.pairing.soils?.[0] ? 1 : 0;
    const soilB = b.region.soil_type === b.pairing.soils?.[0] ? 1 : 0;
    return b.confidence.score - a.confidence.score || soilB - soilA;
  });
}

export function storedPairs() {
  return { parents: PARENTS, matrix: CROSS_MATRIX };
}
