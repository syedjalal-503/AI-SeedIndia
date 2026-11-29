/**
 * Stored cross lookup for the eight rice parents carried over from the original
 * breeding matrix. Kept separate from the Seed Combiner's all-pairs ranking so
 * these 64 outcomes stay instant and stable while the wider search is computed.
 *
 * These are trait-combination records, not inheritance predictions.
 */
import { TRAIT_LABELS, citedEvidence, getVariety } from "../data/index.js";

export const PARENT_IDS = ["v03", "v04", "v01", "v05", "v06", "v07", "v08", "v09"];

export const STRESS_ORDER = ["drought", "flood", "salinity", "heat", "cold", "pest"];
export const LEVEL_RANK = { High: 3, Medium: 2, Low: 1, Unknown: 0 };

export const PARENTS = PARENT_IDS.map((id) => {
  const variety = getVariety(id);
  return {
    id: variety.id,
    name: variety.name,
    crop: variety.crop,
    region: variety.states[0],
    traits: variety.traits.map((t) => TRAIT_LABELS[t.type] || t.type),
    stress: variety.traits.filter(
      (t) => !["aroma", "nutrition"].includes(t.type) && t.level !== "Unknown",
    ),
    evidence: citedEvidence(variety),
  };
});

export function traitLevel(variety, type) {
  return variety.stress.find((t) => t.type === type)?.level || "Unknown";
}

/** Which recorded tolerances two parents could bring together. */
export function combineStress(a, b) {
  return STRESS_ORDER.map((type) => {
    const aLevel = traitLevel(a, type);
    const bLevel = traitLevel(b, type);
    if (aLevel === "Unknown" && bLevel === "Unknown") return null;
    const level = LEVEL_RANK[aLevel] >= LEVEL_RANK[bLevel] ? aLevel : bLevel;
    return {
      type,
      level,
      aLevel,
      bLevel,
      from: [aLevel !== "Unknown" && a.name, bLevel !== "Unknown" && b.name].filter(Boolean),
    };
  }).filter(Boolean);
}

/** Put real, sourced outcomes here as they are verified. */
const VERIFIED_OVERRIDES = {};

export function buildOutcome(a, b) {
  const key = [a.id, b.id].sort().join("-");
  if (VERIFIED_OVERRIDES[key]) {
    return { ...VERIFIED_OVERRIDES[key], verified: true };
  }
  if (a.id === b.id) {
    return {
      rating: "Self",
      stress: combineStress(a, a),
      traits: a.traits,
      notes: "Same variety on both sides. Use this to multiply seed, not to create new combinations.",
      verified: false,
    };
  }

  const stress = combineStress(a, b);
  const strong = stress.filter((s) => s.level === "High" || s.level === "Medium").length;
  const rating = strong >= 3 ? "Strong" : strong === 2 ? "Good" : "Limited";
  const notes = [];
  const shared = stress.filter((s) => s.aLevel !== "Unknown" && s.bLevel !== "Unknown");

  if (shared.length) {
    notes.push(
      `Both parents already have recorded ${shared
        .map((s) => `${TRAIT_LABELS[s.type].toLowerCase()} (${s.aLevel}/${s.bLevel})`)
        .join(", ")}.`,
    );
  }
  if (a.region === b.region) notes.push(`Both come from ${a.region}.`);
  else
    notes.push(
      `Different origins (${a.region} and ${b.region}). Flowering times may not overlap, so check before crossing.`,
    );
  notes.push(
    "This only shows which recorded tolerances could be combined, not what the offspring will inherit.",
  );

  return {
    rating,
    stress,
    traits: [...new Set([...a.traits, ...b.traits])],
    notes: notes.join(" "),
    verified: false,
  };
}

export const CROSS_MATRIX = Object.fromEntries(
  PARENTS.map((a) => [a.id, Object.fromEntries(PARENTS.map((b) => [b.id, buildOutcome(a, b)]))]),
);

export function getParent(id) {
  return PARENTS.find((p) => p.id === id) || null;
}
