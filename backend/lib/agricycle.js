// AgriCycle rule engine.
// Transparent, rule-based agronomy. No yield, profit or nutrient claims:
// every estimate is derived only from quantities the farmer typed and a
// labelled recovery factor with a source on the method record.
import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const DATA_DIR = path.resolve(here, "..", "..", "data");

let cache = null;
export async function loadAgriCycle() {
  if (cache) return cache;
  cache = JSON.parse(await readFile(path.join(DATA_DIR, "agricycle.json"), "utf8"));
  return cache;
}

const norm = (value) => String(value || "").trim().toLowerCase();

function findCrop(data, value) {
  if (!value) return null;
  return (
    data.crops.find((c) => c.id === value) ||
    data.crops.find((c) => norm(c.name) === norm(value)) ||
    null
  );
}

function findRule(data, mainCrop, companion) {
  if (!mainCrop || !companion) return null;
  return (
    data.intercropRules.find((r) => r.main === mainCrop.id && r.companion === companion.id) ||
    data.intercropRules.find((r) => r.main === companion.id && r.companion === mainCrop.id) ||
    null
  );
}

/**
 * Returns every documented companion for a main crop, plus a crop-specific
 * explanation of why it fits (or does not fit) the farm conditions.
 * `ruleMatch` is a transparent checklist score, never a yield prediction.
 */
export async function planCrops({ mainCrop, companion, season, soil, water, areaAcres }) {
  const data = await loadAgriCycle();
  const main = findCrop(data, mainCrop);
  if (!main) {
    const error = `Unknown main crop "${mainCrop}". Choose a crop from the supported list.`;
    return { error, crops: data.crops.map((c) => ({ id: c.id, name: c.name, category: c.category })) };
  }
  const wantedCompanion = companion ? findCrop(data, companion) : null;
  if (companion && !wantedCompanion) {
    return { error: `Unknown companion crop "${companion}".`, crops: data.crops.map((c) => ({ id: c.id, name: c.name })) };
  }

  let rules = data.intercropRules.filter((r) => r.main === main.id || r.companion === main.id);
  if (wantedCompanion) rules = rules.filter((r) => r.main === wantedCompanion.id || r.companion === wantedCompanion.id);

  if (!rules.length) {
    return {
      mainCrop: { id: main.id, name: main.name },
      documented: false,
      message: wantedCompanion
        ? `No documented intercropping record for ${main.name} with ${wantedCompanion.name} in this dataset.`
        : `No documented intercropping record for ${main.name} in this dataset.`,
      gaps: ["No public intercropping evidence is stored for this combination. Do not assume compatibility.", "A local Krishi Vigyan Kendra trial is needed before changing practice."],
      results: [],
      allCrops: data.crops,
    };
  }

  const results = rules.map((rule) => {
    const partnerId = rule.main === main.id ? rule.companion : rule.main;
    const partner = findCrop(data, partnerId);
    const reasons = [];
    const gaps = [];
    let points = 0;
    let max = 0;

    // Season: 30 points when explicitly matched.
    max += 30;
    if (season) {
      if ((rule.seasons || []).map(norm).includes(norm(season))) {
        points += 30;
        reasons.push(`Documented as a ${rule.seasons.join("/")} system, matching ${season}.`);
      } else {
        gaps.push(`This pairing is documented for ${rule.seasons.join("/")}, not ${season}. Seasonal fit is unverified.`);
      }
    } else {
      gaps.push("Growing season was not provided, so seasonal fit is unverified.");
    }

    // Soil: 30 points when the selected soil matches a listed soil.
    max += 30;
    if (soil) {
      const soilMatch = (rule.soils || []).some((s) => norm(soil).includes(norm(s)) || norm(s).includes(norm(soil)));
      if (soilMatch) {
        points += 30;
        reasons.push(`Soil type ${soil} appears in the documented soil list for this system.`);
      } else {
        gaps.push(`The stored record does not cover ${soil} soil. Check locally before planting.`);
      }
    } else {
      gaps.push("Soil type was not provided, so soil fit is unverified.");
    }

    // Water: 20 points when the farmer says the field has the water the system needs.
    max += 20;
    if (water) {
      const w = norm(water);
      const rainfedSystem = /rainfed|low|scarce|dry/i.test(rule.water);
      if (w === "rainfed" && rainfedSystem) {
        points += 20;
        reasons.push("Both the farm and the documented system are rainfed.");
      } else if (w === "irrigated" && !rainfedSystem) {
        points += 20;
        reasons.push("Irrigation matches the documented system.");
      } else if (w === "irrigated" && rainfedSystem) {
        points += 12;
        reasons.push("The system is documented as rainfed; irrigation is additional, so do not overwater the legume.");
      } else {
        points += 10;
        gaps.push(`Water availability (${water}) differs from the documented system. Confirm irrigation and drainage.`);
      }
    } else {
      gaps.push("Water availability was not provided.");
    }

    // Area: only used to report scale, never to predict yield.
    let areaNote = null;
    if (Number(areaAcres) > 0) {
      areaNote = `${Number(areaAcres)} acre(s) entered. Row proportions still follow the local package of practice, not this tool.`;
    }

    gaps.push("No soil test was supplied, so nutrient adjustment is not recommended here.");
    gaps.push("Variety choice, seed rate and herbicide compatibility must be confirmed with the local KVK or extension officer.");

    return {
      id: `${rule.main}--${rule.companion}`,
      mainCrop: { id: main.id, name: main.name },
      companionCrop: { id: partner?.id || partnerId, name: partner?.name || partnerId },
      arrangement: rule.arrangement,
      spacing: rule.spacing,
      water: rule.water,
      nutrients: rule.nutrients,
      benefits: rule.benefits,
      risks: rule.risks,
      seasons: rule.seasons,
      soils: rule.soils,
      evidence: rule.evidence,
      why: reasons,
      gaps,
      ruleMatch: { points, max, label: "Rule match — not a yield prediction" },
      areaNote,
      residues: [main, partner].filter(Boolean).map((crop) => ({ cropId: crop.id, crop: crop.name, residues: crop.residues })),
    };
  });

  results.sort((a, b) => b.ruleMatch.points - a.ruleMatch.points);
  return {
    mainCrop: { id: main.id, name: main.name },
    documented: true,
    results,
    allCrops: data.crops,
    note: "Rule match counts only the conditions explicitly covered by the stored record. It is not a yield, profit or suitability guarantee.",
  };
}

export async function residueOptions(cropIds = []) {
  const data = await loadAgriCycle();
  const ids = new Set(cropIds.map(norm));
  return data.crops
    .filter((c) => !ids.size || ids.has(c.id) || ids.has(norm(c.name)))
    .map((c) => ({ cropId: c.id, crop: c.name, residues: c.residues }));
}

/** Build method recommendations for each residue line the farmer entered. */
export async function analyseWaste(lines = []) {
  const data = await loadAgriCycle();
  const items = [];
  const gaps = [];

  for (const line of lines) {
    const crop = findCrop(data, line.cropId || line.crop);
    const type = line.residueType;
    if (!crop) {
      gaps.push(`Unknown crop "${line.cropId || line.crop}" skipped.`);
      continue;
    }
    const residue = (crop.residues || []).find((r) => norm(r.type) === norm(type));
    if (!residue) {
      gaps.push(`${crop.name} does not list residue type "${type}" in this dataset.`);
      continue;
    }
    const quantity = Number(line.quantityKg);
    const qty = Number.isFinite(quantity) && quantity > 0 ? quantity : null;
    if (qty === null) gaps.push(`No quantity entered for ${crop.name} ${type}; methods are shown without an estimate.`);

    const methods = data.methods
      .filter((m) => m.accepts.some((a) => norm(a) === norm(type)))
      .map((m) => {
        let estimate = null;
        if (qty && m.recoveryFactor) {
          estimate = {
            label: "Estimate",
            lowKg: Math.round(qty * m.recoveryFactor.low),
            highKg: Math.round(qty * m.recoveryFactor.high),
            basis: m.recoveryFactor.basis,
            note: "Planning estimate only. Measure your own output before relying on it.",
          };
        }
        return {
          id: m.id,
          name: m.name,
          requirements: m.requirements,
          duration: m.duration,
          benefits: m.benefits,
          safety: m.safety,
          sources: m.sources,
          estimate,
        };
      });

    items.push({
      cropId: crop.id,
      crop: crop.name,
      residueType: type,
      quantityKg: qty,
      methods,
    });
  }

  return { items, gaps, note: data.impactAssumptions.recyclingDefinition };
}

/** Aggregate recorded reuse for one farm. */
export async function impactFor(farm, records = [], analyses = []) {
  // The latest residue analysis is the farmer's declaration of what the field
  // produced. Reuse records are assignments of that material to a method.
  // Counting both would double the residues, so only fall back to records when
  // no analysis exists.
  const latestAnalysis = analyses[analyses.length - 1] || null;
  const declaredKg = latestAnalysis
    ? (latestAnalysis.lines || []).reduce((sum, line) => sum + (Number(line.quantityKg) || 0), 0)
    : 0;
  const recordedKg = records.reduce((sum, r) => sum + (Number(r.quantityKg) || 0), 0);
  const totalGeneratedKg = declaredKg > 0 ? declaredKg : recordedKg;
  const reusedKg = Math.min(
    totalGeneratedKg,
    records.filter((r) => r.methodId).reduce((sum, r) => sum + (Number(r.quantityKg) || 0), 0),
  );
  const remainingKg = Math.max(0, totalGeneratedKg - reusedKg);

  const data = await loadAgriCycle();
  let compostLow = 0;
  let compostHigh = 0;
  let compostNote = null;
  for (const record of records) {
    const method = data.methods.find((m) => m.id === record.methodId);
    if (!method || !method.recoveryFactor) continue;
    const qty = Number(record.quantityKg) || 0;
    compostLow += qty * method.recoveryFactor.low;
    compostHigh += qty * method.recoveryFactor.high;
  }

  const byMethod = {};
  for (const record of records) {
    if (!record.methodId) continue;
    byMethod[record.methodId] = (byMethod[record.methodId] || 0) + (Number(record.quantityKg) || 0);
  }

  return {
    farmId: farm?.id || null,
    farmName: farm?.name || null,
    totalGeneratedKg: Math.round(totalGeneratedKg),
    reusedKg: Math.round(reusedKg),
    remainingKg: Math.round(remainingKg),
    recyclingPercent: totalGeneratedKg ? Math.round((reusedKg / totalGeneratedKg) * 100) : null,
    compostEstimate: compassCheck(compostLow, compostHigh),
    byMethod,
    measurement: {
      entered: "Quantities are what the farmer entered.",
      estimated: "Compost/biochar output is an estimate from a labelled recovery range, not a measured value.",
      fertiliserSaving: "Not calculated: no soil test or compost analysis is stored, so no fertiliser saving is claimed.",
    },
    note: data.impactAssumptions.recyclingDefinition,
    analyses: analyses.length,
    gaps: [
      "Residue quantities are farmer-entered, not weighed by the platform.",
      "No fertiliser saving is estimated without a soil test and compost analysis.",
    ],
  };
}

function compassCheck(low, high) {
  return {
    label: "Estimate",
    lowKg: Math.round(low),
    highKg: Math.round(high),
    basis: "Sum of the labelled recovery ranges of the selected methods.",
  };
}
