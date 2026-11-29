import { useMemo, useState } from "react";
import { ArrowLeftRight, ShieldAlert, MapPin, X, Sparkles } from "lucide-react";
import { TRAIT_LABELS, citedEvidence, getVariety } from "../data/index.js";
import { streamAdvisor } from "../services/api.js";
import { crossContext } from "../services/aiContext.js";
import EvidenceBadge from "../components/ui/EvidenceBadge.jsx";
import "./BreedingParentFinder.css";

/* ------------------------------------------------------------------
   The same 8 parent varieties as the original stored matrix.
   Traits now come from the shared AI-SeedIndia dataset so the cross view and
   the rest of the app cannot drift apart.
------------------------------------------------------------------- */
const PARENT_IDS = ["v03", "v04", "v01", "v05", "v06", "v07", "v08", "v09"];

const PARENTS = PARENT_IDS.map((id) => {
  const variety = getVariety(id);
  return {
    id: variety.id,
    name: variety.name,
    crop: variety.crop,
    region: `${variety.states[0]}`,
    traits: variety.traits.map((t) => TRAIT_LABELS[t.type] || t.type),
    stress: variety.traits.filter(
      (t) => !["aroma", "nutrition"].includes(t.type) && t.level !== "Unknown",
    ),
    evidence: citedEvidence(variety),
  };
});

const STRESS_ORDER = ["drought", "flood", "salinity", "heat", "cold", "pest"];
const LEVEL_RANK = { High: 3, Medium: 2, Low: 1, Unknown: 0 };
const STRESS_GOALS = ["drought", "flood", "salinity", "heat"];

function traitLevel(variety, type) {
  return variety.stress.find((t) => t.type === type)?.level || "Unknown";
}

/** Which recorded tolerances two parents could bring together. */
function combineStress(a, b) {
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

/* ------------------------------------------------------------------
   VERIFIED RESULTS: put real, sourced outcomes here as you learn them.
   Key = "smallerId-largerId" (ids are strings such as "v01-v03").
------------------------------------------------------------------- */
const VERIFIED_OVERRIDES = {};

function buildOutcome(a, b) {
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

  return { rating, stress, traits: [...new Set([...a.traits, ...b.traits])], notes: notes.join(" "), verified: false };
}

const CROSS_MATRIX = Object.fromEntries(
  PARENTS.map((a) => [a.id, Object.fromEntries(PARENTS.map((b) => [b.id, buildOutcome(a, b)]))]),
);

const byId = (id) => PARENTS.find((p) => p.id === id);

function parentEvidenceLevel(parent, type) {
  const trait = parent.stress.find((t) => t.type === type);
  if (!trait) return "Low";
  const ev = parent.evidence.find((e) => e.id === trait.evidence_id);
  return ["Field-trial verified", "Documented"].includes(ev?.strength) ? "Medium" : "Low";
}

export default function BreedingParentFinder() {
  const [parentA, setParentA] = useState(null);
  const [parentB, setParentB] = useState(null);
  const [goal, setGoal] = useState("Any");
  const [question, setQuestion] = useState("");
  const [aiText, setAiText] = useState("");
  const [aiError, setAiError] = useState("");
  const [aiLoading, setAiLoading] = useState(false);

  const a = parentA ? byId(parentA) : null;
  const b = parentB ? byId(parentB) : null;
  const outcome = a && b ? CROSS_MATRIX[a.id][b.id] : null;

  const goalMet =
    outcome && goal !== "Any" ? outcome.stress.some((s) => s.type === goal && s.level !== "Low") : null;

  function pickFromMatrix(rowId, colId) {
    setAiText("");
    setAiError("");
    setParentA(rowId);
    setParentB(colId);
  }

  function pickParent(id) {
    setAiText("");
    setAiError("");
    if (parentA === id) return setParentA(null);
    if (parentB === id) return setParentB(null);
    if (!parentA) return setParentA(id);
    if (!parentB) return setParentB(id);
    setParentB(id);
  }

  function reset() {
    setParentA(null);
    setParentB(null);
    setAiText("");
    setAiError("");
  }

  // Sends the selected cross to /api/groq (streamed). Key stays on the server.
  async function askAi(questionText = question) {
    if (!a || !b || !outcome) return;
    setAiLoading(true);
    setAiError("");
    setAiText("");
    try {
      const context = crossContext(
        { name: a.name, crop: a.crop, state: a.region, stress: a.stress, evidence: a.evidence },
        { name: b.name, crop: b.crop, state: b.region, stress: b.stress, evidence: b.evidence },
        {
          rating: outcome.rating,
          combinedStress: outcome.stress,
          notes: outcome.notes,
          verified: outcome.verified,
        },
        goal,
      );
      await streamAdvisor({
        messages: [
          {
            role: "user",
            content:
              questionText.trim() ||
              "Explain this cross, which tolerances could combine, and what I should check before doing it.",
          },
        ],
        context,
        language: "en",
        onDelta: (_delta, full) => setAiText(full),
      });
    } catch (err) {
      setAiError(err.message || "Could not reach the AI service.");
    } finally {
      setAiLoading(false);
    }
  }

  function cellClass(row, col) {
    const o = CROSS_MATRIX[row.id][col.id];
    const classes = ["bpf-cell", `r-${o.rating.toLowerCase()}`];
    if (goal !== "Any") {
      const hasGoal = o.stress.some((s) => s.type === goal && s.level !== "Low");
      classes.push(hasGoal ? "goal-yes" : "goal-no");
    }
    if (row.id === parentA && col.id === parentB) classes.push("is-picked");
    return classes.join(" ");
  }

  return (
    <div className="bpf">
      <header className="bpf-heading">
        <p className="eyebrow">Breeding Parent Finder</p>
        <h1>Combine two parents, see which tolerances could meet</h1>
        <p>
          Pick two parents to see the stress tolerances each brings and what the stored cross record
          says. All 64 combinations remain in the table below. This is a breeding lead, not an
          inheritance prediction.
        </p>
      </header>

      <section className="bpf-step">
        <h2><span className="bpf-n">1</span> What do you want in the offspring?</h2>
        <div className="bpf-chips" role="radiogroup" aria-label="Target stress trait">
          {["Any", ...STRESS_GOALS].map((t) => (
            <button
              key={t}
              type="button"
              role="radio"
              aria-checked={goal === t}
              className={`bpf-chip ${goal === t ? "on" : ""}`}
              onClick={() => setGoal(t)}
            >
              {t === "Any" ? "No specific goal" : TRAIT_LABELS[t]}
            </button>
          ))}
        </div>
      </section>

      <section className="bpf-step">
        <h2><span className="bpf-n">2</span> Choose two parents</h2>
        <div className="bpf-parents">
          {PARENTS.map((p) => {
            const slot = p.id === parentA ? "A" : p.id === parentB ? "B" : null;
            const hasGoal = goal !== "Any" && traitLevel(p, goal) !== "Unknown";
            return (
              <button
                key={p.id}
                type="button"
                className={`bpf-parent ${slot ? "picked" : ""} ${hasGoal ? "has-goal" : ""}`}
                onClick={() => pickParent(p.id)}
                aria-pressed={!!slot}
              >
                {slot && <span className="bpf-slot-badge">Parent {slot}</span>}
                <strong>{p.name}</strong>
                <span className="bpf-where"><MapPin size={13} /> {p.region}</span>
                <span className="bpf-mini-traits">
                  {p.stress.length
                    ? p.stress.map((t) => `${TRAIT_LABELS[t.type]} ${t.level}`).join(" · ")
                    : "No stress rating recorded"}
                </span>
                {hasGoal && (
                  <span className="bpf-goal-flag">
                    {TRAIT_LABELS[goal]} {traitLevel(p, goal)}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </section>

      <section className="bpf-result" aria-live="polite">
        {outcome ? (
          <>
            <div className="bpf-result-head">
              <div className="bpf-cross-title">
                <strong>{a.name}</strong>
                <span className="bpf-x">×</span>
                <strong>{b.name}</strong>
              </div>
              <div className="bpf-actions">
                <button type="button" onClick={() => { setParentA(parentB); setParentB(parentA); }}>
                  <ArrowLeftRight size={15} /> Swap parents
                </button>
                <button type="button" onClick={reset}><X size={15} /> Clear</button>
              </div>
            </div>

            <div className="bpf-result-body">
              <div className={`bpf-rating r-${outcome.rating.toLowerCase()}`}>
                <span>Recorded combination</span>
                <strong>{outcome.rating}</strong>
              </div>

              <div className="bpf-result-main">
                {goalMet !== null && (
                  <p className={`bpf-goal-line ${goalMet ? "yes" : "no"}`}>
                    {goalMet
                      ? `Yes: at least one parent has a recorded ${TRAIT_LABELS[goal].toLowerCase()} tolerance.`
                      : `No: neither parent has a recorded ${TRAIT_LABELS[goal].toLowerCase()} tolerance.`}
                  </p>
                )}

                <h3>Stress tolerances each parent could contribute</h3>
                <div className="bpf-stress-wrap">
                  <table className="bpf-stress-table">
                    <thead>
                      <tr>
                        <th scope="col">Stress</th>
                        <th scope="col">{a.name}</th>
                        <th scope="col">{b.name}</th>
                        <th scope="col">Combined outlook</th>
                      </tr>
                    </thead>
                    <tbody>
                      {outcome.stress.length ? (
                        outcome.stress.map((s) => (
                          <tr key={s.type}>
                            <th scope="row">{TRAIT_LABELS[s.type]}</th>
                            <td>{s.aLevel}</td>
                            <td>{s.bLevel}</td>
                            <td>
                              <span className={`badge ${s.level === "High" ? "badge-high" : s.level === "Medium" ? "badge-medium" : "badge-low"}`}>
                                {s.level}
                              </span>
                              <span className="bpf-from">from {s.from.join(" + ")}</span>
                            </td>
                          </tr>
                        ))
                      ) : (
                        <tr>
                          <td colSpan={4}>Neither parent has a usable stress-tolerance record.</td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>

                <div className="bpf-evidence-row">
                  <span className="bpf-evidence-label">Parent evidence</span>
                  <span className="inline">{a.name} <EvidenceBadge level={parentEvidenceLevel(a, outcome.stress[0]?.type)} showLabel={false} /></span>
                  <span className="inline">{b.name} <EvidenceBadge level={parentEvidenceLevel(b, outcome.stress[0]?.type)} showLabel={false} /></span>
                </div>

                <p className="bpf-notes">{outcome.notes}</p>
                <p className="bpf-notes">
                  Cross direction: {a.name} as female, {b.name} as male. Use Swap parents for the reverse.
                </p>
              </div>
            </div>

            <div className="bpf-ai">
              <h3><Sparkles size={15} /> Ask the AI about this cross</h3>
              <div className="bpf-ai-row">
                <input
                  type="text"
                  value={question}
                  onChange={(e) => setQuestion(e.target.value)}
                  placeholder="Optional: e.g. What should I check before crossing these?"
                  aria-label="Question for the AI"
                  onKeyDown={(e) => e.key === "Enter" && !aiLoading && askAi()}
                />
                <button type="button" onClick={() => askAi()} disabled={aiLoading}>
                  {aiLoading ? "Thinking…" : "Ask AI"}
                </button>
              </div>
              {aiError && <p className="bpf-ai-error">{aiError}</p>}
              {aiText && <div className="bpf-ai-answer">{aiText}{aiLoading && <span className="bpf-caret">▍</span>}</div>}
              <p className="bpf-ai-note">Answers use only the stored parent and {outcome.verified ? "verified" : "prototype"} cross data.</p>
            </div>

            <p className="bpf-flag">
              <ShieldAlert size={15} />
              {outcome.verified
                ? `Verified result${outcome.source ? `: ${outcome.source}` : ""}.`
                : "Prototype estimate built from unverified trait lists. It shows which traits could combine, not what the offspring will actually inherit."}
            </p>
          </>
        ) : (
          <p className="bpf-placeholder">
            {parentA ? "Now pick the second parent." : "Pick a parent to start. Your cross summary appears here."}
          </p>
        )}
      </section>

      <section className="bpf-step">
        <h2>All 64 stored outcomes</h2>
        <p className="bpf-help">
          Rows are Parent A, columns are Parent B. Tap any cell to open that cross.
          {goal !== "Any" && ` Highlighted cells have a recorded ${TRAIT_LABELS[goal].toLowerCase()} tolerance.`}
        </p>
        <div className="bpf-matrix-wrap">
          <table className="bpf-matrix">
            <thead>
              <tr>
                <th><span className="sr-only">Parent A / Parent B</span></th>
                {PARENTS.map((p) => <th key={p.id} scope="col">{p.name}</th>)}
              </tr>
            </thead>
            <tbody>
              {PARENTS.map((row) => (
                <tr key={row.id}>
                  <th scope="row">{row.name}</th>
                  {PARENTS.map((col) => {
                    const o = CROSS_MATRIX[row.id][col.id];
                    return (
                      <td key={col.id}>
                        <button
                          type="button"
                          className={cellClass(row, col)}
                          onClick={() => pickFromMatrix(row.id, col.id)}
                          aria-label={`${row.name} crossed with ${col.name}: ${o.rating}`}
                        >
                          {o.rating}
                        </button>
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="bpf-legend">
          <span className="bpf-key r-strong">Strong: 3+ tolerances</span>
          <span className="bpf-key r-good">Good: 2 tolerances</span>
          <span className="bpf-key r-limited">Limited: 0–1 tolerance</span>
          <span className="bpf-key r-self">Self: same variety</span>
        </div>
      </section>

      <div className="bpf-note">
        <ShieldAlert size={19} />
        <div>
          <strong>About these records</strong>
          <p>
            Stress levels come from the shared AI-SeedIndia dataset and remain unverified. Replace them by
            adding sourced results to the variety evidence and to VERIFIED_OVERRIDES in this file. No
            breeding or climate suitability claim is made.
          </p>
        </div>
      </div>
    </div>
  );
}
