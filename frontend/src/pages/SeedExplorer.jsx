import { useMemo, useState } from "react";
import { ArrowLeftRight, ShieldAlert, MapPin, X } from "lucide-react";
import "./SeedExplorer.css";

/* ------------------------------------------------------------------
   8 PARENT VARIETIES (prototype data, traits NOT verified)
------------------------------------------------------------------- */
const PARENTS = [
  { id: 1, name: "Kalanamak", region: "Uttar Pradesh", traits: ["Aroma"] },
  { id: 2, name: "Navara", region: "Kerala", traits: ["Red kernel"] },
  { id: 3, name: "Pokkali", region: "Kerala", traits: ["Salt tolerance"] },
  { id: 4, name: "Mapillai Samba", region: "Tamil Nadu", traits: ["Red kernel", "Seedling vigour"] },
  { id: 5, name: "Chak-Hao", region: "Manipur", traits: ["Black kernel", "Aroma"] },
  { id: 6, name: "Gobindobhog", region: "West Bengal", traits: ["Aroma", "Short grain"] },
  { id: 7, name: "Kattuyanam", region: "Tamil Nadu", traits: ["Drought tolerance", "Tall plant"] },
  { id: 8, name: "Kalajira", region: "Odisha", traits: ["Aroma", "Small grain"] },
];

const ALL_TRAITS = [...new Set(PARENTS.flatMap((p) => p.traits))].sort();

/* ------------------------------------------------------------------
   VERIFIED RESULTS: put real, sourced outcomes here as you learn them.
   Key = "smallerId-largerId". They replace the generated estimate.
   Example:
   "3-6": { rating: "Good", notes: "F1 tested 2026, 62% germination", source: "Field log" },
------------------------------------------------------------------- */
const VERIFIED_OVERRIDES = {};

/* ------------------------------------------------------------------
   THE 8x8 MATRIX: built once, stored as a lookup table.
   CROSS_MATRIX[a][b] gives the outcome for Parent A x Parent B.
------------------------------------------------------------------- */
function buildOutcome(a, b) {
  const key = [a.id, b.id].sort((x, y) => x - y).join("-");
  if (VERIFIED_OVERRIDES[key]) {
    return { ...VERIFIED_OVERRIDES[key], verified: true };
  }
  if (a.id === b.id) {
    return {
      rating: "Self",
      traits: a.traits,
      notes: "Same variety on both sides. Use this to multiply seed, not to create new combinations.",
      verified: false,
    };
  }
  const traits = [...new Set([...a.traits, ...b.traits])];
  const shared = a.traits.filter((t) => b.traits.includes(t));
  const newCount = traits.length;
  const rating = newCount >= 3 ? "Strong" : newCount === 2 ? "Good" : "Limited";
  const notes = [];
  if (shared.length) notes.push(`Both parents are reported to carry: ${shared.join(", ")}.`);
  if (a.region === b.region) notes.push(`Both come from ${a.region}.`);
  else notes.push(`Different regions (${a.region} and ${b.region}). Flowering times may not match, so check before crossing.`);
  return { rating, traits, notes: notes.join(" "), verified: false };
}

const CROSS_MATRIX = Object.fromEntries(
  PARENTS.map((a) => [a.id, Object.fromEntries(PARENTS.map((b) => [b.id, buildOutcome(a, b)]))])
);

const byId = (id) => PARENTS.find((p) => p.id === id);

export default function BreedingParentFinder() {
  const [parentA, setParentA] = useState(null);
  const [parentB, setParentB] = useState(null);
  const [goal, setGoal] = useState("Any");
  const [question, setQuestion] = useState("");
  const [aiText, setAiText] = useState("");
  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState("");

  const outcome = parentA && parentB ? CROSS_MATRIX[parentA][parentB] : null;
  const a = parentA ? byId(parentA) : null;
  const b = parentB ? byId(parentB) : null;

  // Which parent contributes which trait
  const contributions = useMemo(() => {
    if (!a || !b || !outcome) return [];
    return outcome.traits.map((t) => ({
      trait: t,
      from: [a.traits.includes(t) && a.name, b.traits.includes(t) && b.name].filter(Boolean),
    }));
  }, [a, b, outcome]);

  const goalMet = outcome && goal !== "Any" ? outcome.traits.includes(goal) : null;

  // Matrix cell click: first click sets A, second sets B
  function pickFromMatrix(rowId, colId) {
    setAiText("");
    setAiError("");
    setParentA(rowId);
    setParentB(colId);
  }

  // Parent list click: fill A first, then B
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

  // Sends the selected cross to YOUR backend (/api/groq), which calls Groq.
  // The API key stays on the server, never in this file.
  async function askGroq() {
    if (!a || !b || !outcome) return;
    setAiLoading(true);
    setAiError("");
    setAiText("");
    try {
      const res = await fetch("/api/groq", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          parentA: a,
          parentB: b,
          goal,
          outcome,
          question: question.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Request failed");
      setAiText(data.answer);
    } catch (err) {
      setAiError(err.message || "Could not reach the AI service.");
    } finally {
      setAiLoading(false);
    }
  }

  function cellClass(row, col) {
    const o = CROSS_MATRIX[row.id][col.id];
    const classes = ["bpf-cell", `r-${o.rating.toLowerCase()}`];
    if (goal !== "Any") classes.push(o.traits.includes(goal) ? "goal-yes" : "goal-no");
    if (row.id === parentA && col.id === parentB) classes.push("is-picked");
    return classes.join(" ");
  }

  return (
    <div className="bpf">
      <header className="bpf-heading">
        <h1>Breeding Parent Finder</h1>
        <p>Pick two parents to see what the cross is expected to give. All 64 combinations are stored in the table below.</p>
      </header>

      {/* STEP 1 */}
      <section className="bpf-step">
        <h2><span className="bpf-n">1</span> What do you want in the offspring?</h2>
        <div className="bpf-chips" role="radiogroup" aria-label="Target trait">
          {["Any", ...ALL_TRAITS].map((t) => (
            <button
              key={t}
              type="button"
              role="radio"
              aria-checked={goal === t}
              className={`bpf-chip ${goal === t ? "on" : ""}`}
              onClick={() => setGoal(t)}
            >
              {t === "Any" ? "No specific goal" : t}
            </button>
          ))}
        </div>
      </section>

      {/* STEP 2 */}
      <section className="bpf-step">
        <h2><span className="bpf-n">2</span> Choose two parents</h2>
        <div className="bpf-parents">
          {PARENTS.map((p) => {
            const slot = p.id === parentA ? "A" : p.id === parentB ? "B" : null;
            const hasGoal = goal !== "Any" && p.traits.includes(goal);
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
                <span className="bpf-mini-traits">{p.traits.join(" · ")}</span>
                {hasGoal && <span className="bpf-goal-flag">Has {goal}</span>}
              </button>
            );
          })}
        </div>
      </section>

      {/* RESULT */}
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
                <span>Expected outcome</span>
                <strong>{outcome.rating}</strong>
              </div>

              <div className="bpf-result-main">
                {goalMet !== null && (
                  <p className={`bpf-goal-line ${goalMet ? "yes" : "no"}`}>
                    {goalMet
                      ? `Yes: this pairing includes ${goal}.`
                      : `No: neither parent is listed with ${goal}.`}
                  </p>
                )}
                <h3>Traits this cross can combine</h3>
                <ul className="bpf-contrib">
                  {contributions.map((c) => (
                    <li key={c.trait}>
                      <span className="bpf-trait">{c.trait}</span>
                      <span>from {c.from.join(" and ")}</span>
                    </li>
                  ))}
                </ul>
                <p className="bpf-notes">{outcome.notes}</p>
                <p className="bpf-notes">Cross direction: {a.name} as female parent, {b.name} as male. Use Swap parents to see the reverse.</p>
              </div>
            </div>

            <div className="bpf-ai">
              <h3>Ask the AI about this cross</h3>
              <div className="bpf-ai-row">
                <input
                  type="text"
                  value={question}
                  onChange={(e) => setQuestion(e.target.value)}
                  placeholder="Optional: e.g. What should I check before crossing these?"
                  aria-label="Question for the AI"
                  onKeyDown={(e) => e.key === "Enter" && !aiLoading && askGroq()}
                />
                <button type="button" onClick={askGroq} disabled={aiLoading}>
                  {aiLoading ? "Thinking..." : "Ask AI"}
                </button>
              </div>
              {aiError && <p className="bpf-ai-error">{aiError}</p>}
              {aiText && <div className="bpf-ai-answer">{aiText}</div>}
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
            {parentA ? "Now pick the second parent." : "Pick a parent to start. Your result will appear here."}
          </p>
        )}
      </section>

      {/* 8x8 MATRIX */}
      <section className="bpf-step">
        <h2>All 64 stored outcomes</h2>
        <p className="bpf-help">Rows are Parent A, columns are Parent B. Tap any cell to open that cross.{goal !== "Any" && ` Highlighted cells include ${goal}.`}</p>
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
          <span className="bpf-key r-strong">Strong: 3+ traits</span>
          <span className="bpf-key r-good">Good: 2 traits</span>
          <span className="bpf-key r-limited">Limited: 1 trait</span>
          <span className="bpf-key r-self">Self: same variety</span>
        </div>
      </section>

      <div className="bpf-note">
        <ShieldAlert size={19} />
        <div>
          <strong>About these records</strong>
          <p>Traits and outcomes are prototype placeholders. Replace them by adding sourced results to VERIFIED_OVERRIDES in this file. No breeding or climate suitability claim is made.</p>
        </div>
      </div>
    </div>
  );
}