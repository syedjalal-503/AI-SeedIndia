import { useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import {
  ArrowLeftRight,
  Bookmark,
  BookmarkCheck,
  Combine,
  Download,
  FileText,
  GitCompareArrows,
  MapPin,
  Search,
  ShieldAlert,
  Sparkles,
  Sprout,
  Wand2,
  X,
} from "lucide-react";
import {
  COMBINER_STRESS,
  CROPS,
  REGIONS,
  SEASONS,
  TRAIT_LABELS,
  VARIETIES,
  getVariety,
} from "../data/index.js";
import { pairingOptions, rankPairs, scorePairByIds, storedPairs } from "../services/combiner.js";
import { combinedPairContext, companionPairingContext } from "../services/aiContext.js";
import { streamAdvisor } from "../services/api.js";
import { exportCombinerCsv, openCombinerReport } from "../services/exportReport.js";
import { useApp } from "../context/AppContext.jsx";
import ConfidenceMeter from "../components/ui/ConfidenceMeter.jsx";
import GapList from "../components/ui/GapList.jsx";
import SourceList from "../components/ui/SourceList.jsx";
import "./SeedCombiner.css";

const WANTED_OPTIONS = ["drought", "flood", "salinity", "heat", "cold", "pest"];
const SOILS = [...new Set(REGIONS.map((region) => region.soil_type))].sort();
const SHORTLIST_KEY = "ai-seed-india-shortlist";

const DEMO_STEPS = [
  {
    title: "A salinity-affected coastal district",
    body: "Alappuzha, Kerala. Salinity is high and fields are waterlogged. We want a rice cross that keeps salinity and flood tolerance while adding drought buffering.",
  },
  {
    title: "Set the Seed Combiner",
    body: "The scenario is loaded: Rice, Alappuzha, salinity stress, with salinity and drought as wanted traits.",
  },
  {
    title: "Read the pair, not just the score",
    body: "Pokkali brings salinity and flood tolerance; Kattuyanam brings drought and pest records. The result shows the score breakdown, risks and gaps.",
  },
  {
    title: "Evidence and gaps travel together",
    body: "Look at the evidence panel and the gap list. Both parents still lack field-trial verification, so the next step is a trial plot — not a seed multiplication decision.",
  },
];

function loadShortlist() {
  try {
    const parsed = JSON.parse(localStorage.getItem(SHORTLIST_KEY) || "[]");
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function traitText(level) {
  return level && level !== "Unknown" ? level : "Unknown";
}

function ScoreRows({ points }) {
  const rows = [
    ["Wanted trait coverage", points.coverage, 35],
    ["Complementarity", points.complement, 20],
    ["Origin climate match", points.climate, 25],
    ["Soil match", points.soil, 10],
    ["Evidence strength", points.evidence, 10],
  ];
  return (
    <div className="breakdown">
      {rows.map(([label, value, max]) => (
        <div className="breakdown-row" key={label}>
          <span className="label">{label}</span>
          <span className="value">{value}/{max}</span>
          <span className="breakdown-track"><span style={{ width: `${(value / max) * 100}%` }} /></span>
        </div>
      ))}
      <div className="breakdown-total">
        <span>Total research-lead score</span>
        <strong>{rows.reduce((sum, row) => sum + row[1], 0)}<small>/100</small></strong>
      </div>
    </div>
  );
}

function AiPanel({ text, loading, error, question, setQuestion, onAsk, language, setLanguage }) {
  return (
    <section className="combiner-ai" aria-live="polite">
      <div className="combiner-ai-head">
        <h3><Sparkles size={15} /> Groq explanation</h3>
        <div className="lang-toggle" role="group" aria-label="Explanation language">
          <button type="button" className={language === "en" ? "on" : ""} onClick={() => setLanguage("en")} aria-pressed={language === "en"}>EN</button>
          <button type="button" className={language === "hi" ? "on" : ""} onClick={() => setLanguage("hi")} aria-pressed={language === "hi"}>हिंदी</button>
        </div>
      </div>
      {error ? (
        <p className="combiner-ai-error" role="alert">{error}</p>
      ) : text ? (
        <p className="combiner-ai-answer">{text}{loading && <span className="combiner-caret">▍</span>}</p>
      ) : (
        <p className="small muted">{loading ? "Explaining this combination from the attached records…" : "An explanation appears automatically when a pair is ready."}</p>
      )}
      <form
        className="combiner-ai-row"
        onSubmit={(event) => {
          event.preventDefault();
          onAsk(question);
        }}
      >
        <input
          value={question}
          onChange={(event) => setQuestion(event.target.value)}
          placeholder={language === "hi" ? "इस जोड़ी के बारे में पूछें…" : "Ask about this combination…"}
          aria-label="Ask the advisor about this combination"
        />
        <button type="submit" className="btn btn-sm" disabled={loading || !question.trim()}>Ask</button>
      </form>
      <p className="small muted">Uses only the supplied records; says “not in the data” when a trait or yield is missing.</p>
    </section>
  );
}

export default function SeedCombiner() {
  const [searchParams, setSearchParams] = useSearchParams();
  const { compareIds, toggleCompare, maxCompare } = useApp();

  const [mode, setMode] = useState(
    searchParams.get("mode") === "companion" ? "companion" : "cross",
  );
  const [regionId, setRegionId] = useState("r01");
  const [crop, setCrop] = useState("Rice");
  const [stress, setStress] = useState("salinity");
  const [wanted, setWanted] = useState(["salinity"]);
  const [parentA, setParentA] = useState("v01");
  const [parentB, setParentB] = useState("v08");

  const [season, setSeason] = useState("Kharif");
  const [soil, setSoil] = useState(REGIONS[0].soil_type);
  const [primaryCrop, setPrimaryCrop] = useState("Millet");
  const [pairingId, setPairingId] = useState("");

  const [language, setLanguage] = useState("en");
  const [aiText, setAiText] = useState("");
  const [aiError, setAiError] = useState("");
  const [aiLoading, setAiLoading] = useState(false);
  const [question, setQuestion] = useState("");

  const [shortlist, setShortlist] = useState(loadShortlist);
  const [demoStep, setDemoStep] = useState(-1);
  const [ready, setReady] = useState(true);

  const aiKeyRef = useRef("");
  const resultRef = useRef(null);
  const evidenceRef = useRef(null);

  // Voice extraction and shared links can preselect the combiner inputs.
  useEffect(() => {
    const nextRegion = searchParams.get("region");
    const nextCrop = searchParams.get("crop");
    const nextStress = searchParams.get("stress");
    const nextMode = searchParams.get("mode");
    if (nextMode === "cross" || nextMode === "companion") setMode(nextMode);
    if (nextRegion && REGIONS.some((item) => item.id === nextRegion)) setRegionId(nextRegion);
    if (nextCrop && CROPS.includes(nextCrop)) setCrop(nextCrop);
    if (nextStress && COMBINER_STRESS.includes(nextStress)) {
      setStress(nextStress);
      if (nextStress !== "other") {
        setWanted((current) =>
          current.length === 1 && current[0] === nextStress ? current : [nextStress],
        );
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchParams.toString()]);

  const region = REGIONS.find((item) => item.id === regionId) || REGIONS[0];
  const parentOptions = useMemo(() => VARIETIES.filter((v) => v.crop === crop), [crop]);
  const a = getVariety(parentA);
  const b = getVariety(parentB);

  useEffect(() => {
    localStorage.setItem(SHORTLIST_KEY, JSON.stringify(shortlist));
  }, [shortlist]);

  // Keep parent selections valid when the crop changes.
  useEffect(() => {
    const options = VARIETIES.filter((v) => v.crop === crop);
    if (!options.some((v) => v.id === parentA)) setParentA(options[0]?.id || "");
    if (!options.some((v) => v.id === parentB)) setParentB(options[1]?.id || options[0]?.id || "");
  }, [crop, parentA, parentB]);

  useEffect(() => {
    setSoil(region.soil_type);
  }, [regionId, region.soil_type]);

  const rankedPairs = useMemo(
    () => rankPairs({ crop, region, stress, wanted }),
    [crop, region, stress, wanted],
  );

  const pair = useMemo(() => {
    if (!a || !b || a.id === b.id) return null;
    return scorePairByIds(a, b, { region, stress, wanted });
  }, [a, b, region, stress, wanted]);

  const pairOptions = useMemo(
    () => pairingOptions({ region, season, soil, stress, primaryCrop }),
    [region, season, soil, stress, primaryCrop],
  );

  useEffect(() => {
    if (!pairOptions.length) {
      setPairingId("");
      return;
    }
    if (!pairOptions.some((option) => option.pairing.id === pairingId)) {
      setPairingId(pairOptions[0].pairing.id);
    }
  }, [pairOptions, pairingId]);

  // If the first visit to Mode B has no sourced pairing for the current
  // selection, move to a documented dryland scenario instead of an empty form.
  useEffect(() => {
    if (mode !== "companion" || pairOptions.length) return;
    setRegionId("r20");
    setSeason("Kharif");
    setPrimaryCrop("Millet");
    setStress("drought");
    setSoil("Sandy");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode]);

  const pairingResult =
    pairOptions.find((option) => option.pairing.id === pairingId) || pairOptions[0] || null;

  // Brief skeleton while a new search runs, matching the rest of the app.
  useEffect(() => {
    setReady(false);
    const timer = setTimeout(() => setReady(true), 160);
    return () => clearTimeout(timer);
  }, [mode, crop, regionId, stress, wanted, parentA, parentB, season, soil, primaryCrop]);

  function askAi(customQuestion = "") {
    const context =
      mode === "cross" ? combinedPairContext(pair) : companionPairingContext(pairingResult);
    if (!context?.kind) return;
    setAiLoading(true);
    setAiError("");
    setAiText("");
    const prompt =
      customQuestion.trim() ||
      (language === "hi"
        ? "इस जोड़ी को सरल भाषा में समझाइए: कौन से गुण मिलते हैं, सबूत कितने मजबूत हैं, क्या अनिश्चित है और पहले क्या जाँचना चाहिए।"
        : "Explain this combination in plain language: which traits combine, how strong the evidence is, what is uncertain, and what to verify first.");
    streamAdvisor({
      messages: [{ role: "user", content: prompt }],
      context,
      language,
      onDelta: (_delta, full) => setAiText(full),
    })
      .catch((err) => setAiError(err.message || "Could not reach the AI service."))
      .finally(() => setAiLoading(false));
  }

  // Auto-explain each new pair or pairing once, after a short pause.
  useEffect(() => {
    const key =
      mode === "cross"
        ? `cross:${pair?.id || ""}:${language}:${stress}:${region.id}`
        : `companion:${pairingResult?.pairing.id || ""}:${language}:${stress}:${region.id}`;
    if (!pair && !pairingResult) return;
    setAiText("");
    setAiError("");
    // Set the key inside the timer so React StrictMode's mount-cleanup-mount
    // cycle still leaves one live timer and one explanation.
    const timer = setTimeout(() => {
      if (aiKeyRef.current === key) return;
      aiKeyRef.current = key;
      askAi("");
    }, 550);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode, pair?.id, pairingResult?.pairing.id, language, stress, region.id]);

  function toggleWanted(type) {
    setWanted((current) =>
      current.includes(type) ? current.filter((item) => item !== type) : [...current, type],
    );
  }

  function changeStress(next) {
    setStress(next);
    if (next !== "other") {
      setWanted((current) => (current.includes(next) ? current : [next, ...current]));
    }
  }

  function suggestPair() {
    if (!rankedPairs.length) return;
    const best = rankedPairs[0];
    setParentA(best.a.id);
    setParentB(best.b.id);
    setTimeout(() => resultRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }), 80);
  }

  function swapParents() {
    setParentA(parentB);
    setParentB(parentA);
  }

  function isSaved(id) {
    return shortlist.some((entry) => entry.id === id);
  }

  function toggleShortlist(entry) {
    setShortlist((current) =>
      current.some((item) => item.id === entry.id)
        ? current.filter((item) => item.id !== entry.id)
        : [entry, ...current].slice(0, 12),
    );
  }

  function compareCross() {
    if (!pair) return;
    for (const variety of [pair.a, pair.b]) {
      if (!compareIds.includes(variety.id)) toggleCompare(variety.id);
    }
  }

  function compareCompanion() {
    if (!pairingResult) return;
    const picks = [
      pairingResult.primaryVarieties[0]?.variety,
      pairingResult.companionVarieties[0]?.variety,
    ].filter(Boolean);
    for (const variety of picks) {
      if (!compareIds.includes(variety.id)) toggleCompare(variety.id);
    }
  }

  function startDemo() {
    setDemoStep(0);
    setSearchParams({ demo: "1" }, { replace: true });
  }

  function closeDemo() {
    setDemoStep(-1);
    setSearchParams({}, { replace: true });
  }

  function nextDemo() {
    if (demoStep >= DEMO_STEPS.length - 1) {
      closeDemo();
      return;
    }
    setDemoStep((step) => step + 1);
  }

  useEffect(() => {
    if (searchParams.get("demo") === "1") setDemoStep(0);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (demoStep < 0) return undefined;
    const onKey = (event) => {
      if (event.key === "Escape") closeDemo();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [demoStep]);

  useEffect(() => {
    if (demoStep < 1) return;
    setMode("cross");
    setRegionId("r01");
    setCrop("Rice");
    setStress("salinity");
    setWanted(["salinity", "drought"]);
    setParentA("v01");
    setParentB("v08");
    if (demoStep === 2) {
      setTimeout(() => resultRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }), 120);
    }
    if (demoStep === 3) {
      setTimeout(() => evidenceRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }), 120);
    }
  }, [demoStep]);

  const stored = useMemo(() => storedPairs(), []);

  return (
    <div className="combiner-page">
      <header className="combiner-hero">
        <div className="combiner-hero-copy">
          <p className="eyebrow">Seed Combiner · the main tool</p>
          <h1>Combine two seeds. See the evidence, not just the score.</h1>
          <p>
            Cross two traditional varieties for a breeding lead, or pair two crops for an
            intercrop or rotation. Every result carries its sources, gaps, confidence and a next
            step.
          </p>
        </div>
        <div className="combiner-hero-actions">
          <button type="button" className="btn btn-gold combiner-demo-btn" onClick={startDemo}>
            <Wand2 size={16} /> Demo mode · 60 sec
          </button>
          <span className="small">Salinity · coastal Kerala</span>
        </div>
      </header>

      <div className="combiner-tabs" role="tablist" aria-label="Combiner mode">
        <button
          type="button"
          role="tab"
          aria-selected={mode === "cross"}
          className={mode === "cross" ? "on" : ""}
          onClick={() => setMode("cross")}
        >
          <Combine size={17} />
          <span><strong>Cross two varieties</strong><small>Breeding lead · same crop</small></span>
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={mode === "companion"}
          className={mode === "companion" ? "on" : ""}
          onClick={() => setMode("companion")}
        >
          <Sprout size={17} />
          <span><strong>Pair two crops</strong><small>Intercropping / rotation</small></span>
        </button>
      </div>

      {mode === "cross" ? (
        <div className="combiner-layout">
          <section className="combiner-form card" aria-label="Cross inputs">
            <div className="combiner-form-head">
              <h2>What are you combining for?</h2>
              <span className="badge badge-neutral">{rankedPairs.length} pairs</span>
            </div>

            <label className="field">
              Crop
              <select value={crop} onChange={(event) => setCrop(event.target.value)}>
                {CROPS.map((item) => <option key={item} value={item}>{item}</option>)}
              </select>
            </label>

            <label className="field">
              Target region
              <select value={regionId} onChange={(event) => setRegionId(event.target.value)}>
                {REGIONS.map((item) => (
                  <option key={item.id} value={item.id}>{item.district}, {item.state}</option>
                ))}
              </select>
            </label>

            <div className="field">
              <span>Main stress</span>
              <div className="chip-row">
                {COMBINER_STRESS.map((item) => (
                  <button
                    key={item}
                    type="button"
                    className={`chip ${stress === item ? "on" : ""}`}
                    aria-pressed={stress === item}
                    onClick={() => changeStress(item)}
                  >
                    {item === "other" ? "Other" : TRAIT_LABELS[item]}
                  </button>
                ))}
              </div>
            </div>

            <div className="field">
              <span>Traits wanted in the offspring</span>
              <div className="chip-row">
                {WANTED_OPTIONS.map((item) => (
                  <button
                    key={item}
                    type="button"
                    className={`chip ${wanted.includes(item) ? "on" : ""}`}
                    aria-pressed={wanted.includes(item)}
                    onClick={() => toggleWanted(item)}
                  >
                    {TRAIT_LABELS[item]}
                  </button>
                ))}
              </div>
              <span className="small muted">Coverage and complementarity make up 55 of the 100 points.</span>
            </div>

            <div className="combiner-parents">
              <label className="field">
                Parent A
                <select value={parentA} onChange={(event) => setParentA(event.target.value)}>
                  {parentOptions.map((variety) => (
                    <option key={variety.id} value={variety.id} disabled={variety.id === parentB}>
                      {variety.name}{variety.stress_data_status ? " · no stress rating" : ""}
                    </option>
                  ))}
                </select>
              </label>
              <button type="button" className="btn btn-icon combiner-swap" onClick={swapParents} aria-label="Swap parents">
                <ArrowLeftRight size={15} />
              </button>
              <label className="field">
                Parent B
                <select value={parentB} onChange={(event) => setParentB(event.target.value)}>
                  {parentOptions.map((variety) => (
                    <option key={variety.id} value={variety.id} disabled={variety.id === parentA}>
                      {variety.name}{variety.stress_data_status ? " · no stress rating" : ""}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            <button type="button" className="btn btn-primary combiner-suggest" onClick={suggestPair} disabled={!rankedPairs.length}>
              <Wand2 size={15} /> Suggest the best pair
            </button>
            <p className="small muted">
              Searches all {parentOptions.length} {crop.toLowerCase()} records, ranks same-crop pairs by
              wanted traits, complementarity, climate, soil and evidence. Unknown scores as no evidence.
            </p>
          </section>

          <div className="combiner-results">
            {!ready ? (
              <div className="combiner-result card">
                <div className="skeleton" style={{ height: 28, width: "48%" }} />
                <div className="skeleton" style={{ height: 14, marginTop: 12, width: "70%" }} />
                <div className="skeleton" style={{ height: 150, marginTop: 16 }} />
              </div>
            ) : pair ? (
              <article className="combiner-result card" ref={resultRef} aria-live="polite">
                <div className="combiner-result-head">
                  <div>
                    <p className="eyebrow">{pair.crop} · {region.district}, {region.state}</p>
                    <h2>{pair.a.name} × {pair.b.name}</h2>
                    <p className="small muted">
                      {wanted.length ? wanted.map((type) => TRAIT_LABELS[type]).join(" · ") : "No trait targets selected"}
                      {pair.stored ? ` · stored ${pair.stored.rating.toLowerCase()} lookup` : " · derived pair"}
                    </p>
                  </div>
                  <div className="combiner-score">
                    <strong>{pair.score}</strong>
                    <span>/100</span>
                    <span className="badge badge-estimate">Estimate</span>
                  </div>
                </div>

                <div className="combiner-result-grid">
                  <div className="combiner-result-main">
                    <h3>Combined traits and who brings what</h3>
                    <div className="table-wrap">
                      <table className="data combiner-traits">
                        <thead>
                          <tr>
                            <th>Wanted trait</th>
                            <th>{pair.a.name}</th>
                            <th>{pair.b.name}</th>
                            <th>Combined outlook</th>
                          </tr>
                        </thead>
                        <tbody>
                          {pair.rows.length ? pair.rows.map((row) => (
                            <tr key={row.type}>
                              <th scope="row">{row.label}</th>
                              <td>{traitText(row.aLevel)}</td>
                              <td>{traitText(row.bLevel)}</td>
                              <td>
                                <span className={`badge ${row.bestLevel === "High" ? "badge-high" : row.bestLevel === "Medium" ? "badge-medium" : row.bestLevel === "Low" ? "badge-low" : "badge-neutral"}`}>
                                  {row.bestLevel}
                                </span>
                                <span className="small muted"> from {row.contributors.join(" + ") || "neither parent"}</span>
                              </td>
                            </tr>
                          )) : (
                            <tr><td colSpan={4}>Select at least one wanted trait to compare.</td></tr>
                          )}
                        </tbody>
                      </table>
                    </div>

                    <div className="combiner-block">
                      <h3>Expected benefit</h3>
                      <ul className="combiner-list">
                        {pair.expectedBenefit.map((item) => <li key={item}>{item}</li>)}
                      </ul>
                    </div>

                    <div className="combiner-two">
                      <div className="combiner-block">
                        <h3><ShieldAlert size={14} /> Risks to check</h3>
                        <ul className="combiner-list combiner-risks">
                          {pair.risks.map((item) => <li key={item}>{item}</li>)}
                        </ul>
                      </div>
                      <div className="combiner-block combiner-next">
                        <h3>Suggested next step</h3>
                        <p>{pair.nextStep}</p>
                      </div>
                    </div>

                    <div className="combiner-evidence" ref={evidenceRef}>
                      <div className="combiner-evidence-head">
                        <div>
                          <h3>Evidence panel</h3>
                          <p className="small muted">Attached to the two parent records, not to the cross itself.</p>
                        </div>
                        <ConfidenceMeter confidence={pair.confidence} />
                      </div>
                      {pair.evidence.length ? (
                        <SourceList evidence={pair.evidence} />
                      ) : (
                        <p className="small muted">No evidence records are attached to either parent.</p>
                      )}
                    </div>

                    <GapList gaps={pair.gaps} title="Gaps and what is missing" />

                    <div className="combiner-actions">
                      <button
                        type="button"
                        className={`btn btn-sm ${isSaved(pair.id) ? "btn-gold" : ""}`}
                        onClick={() => toggleShortlist({
                          id: pair.id,
                          label: `${pair.a.name} × ${pair.b.name}`,
                          detail: `${pair.score}/100 · ${region.district}, ${region.state}`,
                          mode: "cross",
                        })}
                      >
                        {isSaved(pair.id) ? <BookmarkCheck size={14} /> : <Bookmark size={14} />}
                        {isSaved(pair.id) ? "Saved to shortlist" : "Save to shortlist"}
                      </button>
                      <button
                        type="button"
                        className="btn btn-sm"
                        onClick={compareCross}
                        disabled={compareIds.length >= maxCompare && !compareIds.includes(pair.a.id) && !compareIds.includes(pair.b.id)}
                      >
                        <GitCompareArrows size={14} /> Compare parents
                      </button>
                      <button type="button" className="btn btn-sm" onClick={() => openCombinerReport({ pair, region, wanted, stress })}>
                        <FileText size={14} /> Export PDF
                      </button>
                      <button type="button" className="btn btn-sm" onClick={() => exportCombinerCsv({ pair, region, wanted, stress })}>
                        <Download size={14} /> CSV
                      </button>
                    </div>

                    <AiPanel
                      text={aiText}
                      loading={aiLoading}
                      error={aiError}
                      question={question}
                      setQuestion={setQuestion}
                      onAsk={askAi}
                      language={language}
                      setLanguage={setLanguage}
                    />
                  </div>

                  <aside className="combiner-result-side">
                    <h3>Score breakdown</h3>
                    <ScoreRows points={pair.points} />
                    <p className="small muted">
                      A high score is a research lead, not a guarantee. No cross outcome is stored
                      for this pair unless marked above.
                    </p>
                    <div className="divider" />
                    <h3>Other ranked pairs</h3>
                    <div className="combiner-shortlist">
                      {rankedPairs
                        .filter((item) => item.id !== pair.id)
                        .slice(0, 5)
                        .map((item) => (
                          <button
                            key={item.id}
                            type="button"
                            onClick={() => {
                              setParentA(item.a.id);
                              setParentB(item.b.id);
                            }}
                          >
                            <span>{item.a.name} × {item.b.name}</span>
                            <strong>{item.score}</strong>
                          </button>
                        ))}
                    </div>
                  </aside>
                </div>
              </article>
            ) : (
              <div className="empty-state">
                <Search size={26} />
                <strong>Pick two different parents</strong>
                <p>Choose Parent A and Parent B, or ask the combiner to suggest the best pair for your traits.</p>
              </div>
            )}
          </div>
        </div>
      ) : (
        <div className="combiner-layout">
          <section className="combiner-form card" aria-label="Companion crop inputs">
            <div className="combiner-form-head">
              <h2>Where and when?</h2>
              <span className="badge badge-neutral">{pairOptions.length} sourced</span>
            </div>

            <label className="field">
              Region
              <select value={regionId} onChange={(event) => setRegionId(event.target.value)}>
                {REGIONS.map((item) => (
                  <option key={item.id} value={item.id}>{item.district}, {item.state}</option>
                ))}
              </select>
            </label>

            <div className="form-row">
              <label className="field">
                Season
                <select value={season} onChange={(event) => setSeason(event.target.value)}>
                  {SEASONS.map((item) => <option key={item} value={item}>{item}</option>)}
                </select>
              </label>
              <label className="field">
                Soil
                <select value={soil} onChange={(event) => setSoil(event.target.value)}>
                  {SOILS.map((item) => <option key={item} value={item}>{item}</option>)}
                </select>
              </label>
            </div>

            <label className="field">
              Primary crop
              <select value={primaryCrop} onChange={(event) => setPrimaryCrop(event.target.value)}>
                {CROPS.map((item) => <option key={item} value={item}>{item}</option>)}
              </select>
            </label>

            <div className="field">
              <span>Main stress</span>
              <div className="chip-row">
                {COMBINER_STRESS.map((item) => (
                  <button
                    key={item}
                    type="button"
                    className={`chip ${stress === item ? "on" : ""}`}
                    aria-pressed={stress === item}
                    onClick={() => setStress(item)}
                  >
                    {item === "other" ? "Other" : TRAIT_LABELS[item]}
                  </button>
                ))}
              </div>
            </div>

            <p className="small muted">
              Mode B shows only pairings with a source. If none match, it says “No evidence in
              dataset” instead of inventing a companion.
            </p>
          </section>

          <div className="combiner-results">
            {!ready ? (
              <div className="combiner-result card"><div className="skeleton" style={{ height: 220 }} /></div>
            ) : !pairingResult ? (
              <div className="empty-state combiner-no-evidence">
                <ShieldAlert size={28} />
                <strong>No evidence in dataset</strong>
                <p>
                  No sourced {primaryCrop.toLowerCase()} pairing matches {region.district}, {season},{" "}
                  {TRAIT_LABELS[stress] || stress} and {soil} soil. We will not invent one. Try another
                  season, stress or primary crop, or contribute a documented pairing.
                </p>
              </div>
            ) : (
              <article className="combiner-result card" ref={resultRef} aria-live="polite">
                <div className="combiner-result-head">
                  <div>
                    <p className="eyebrow">{pairingResult.pairing.type} · {season} · {region.district}, {region.state}</p>
                    <h2>{pairingResult.pairing.title}</h2>
                    <p className="small muted">{pairingResult.primaryCrop} with {pairingResult.pairing.companion_crop} · {soil} soil</p>
                  </div>
                  <div className="combiner-score combiner-score-text">
                    <span className={`badge ${pairingResult.confidence.level === "Medium" ? "badge-medium" : "badge-low"}`}>
                      {pairingResult.confidence.level} confidence
                    </span>
                    <span className="badge badge-estimate">Source attached</span>
                  </div>
                </div>

                <div className="combiner-result-grid">
                  <div className="combiner-result-main">
                    <div className="combiner-block">
                      <h3>Why this pairing</h3>
                      <p>{pairingResult.pairing.reason}</p>
                    </div>

                    <div className="combiner-two">
                      <div className="combiner-block">
                        <h3>{primaryCrop} variety options</h3>
                        <div className="combiner-variety-list">
                          {pairingResult.primaryVarieties.map((row, index) => (
                            <div key={row.variety.id} className="combiner-variety">
                              <span className="combiner-variety-rank">{index + 1}</span>
                              <div>
                                <strong>{row.variety.name}</strong>
                                <span className="small muted">
                                  {row.variety.states.join(", ")} · {row.trait ? `${TRAIT_LABELS[row.trait.type]} ${row.trait.level}` : "stress trait unknown"}
                                </span>
                              </div>
                              <span className="badge badge-neutral">{row.score}</span>
                            </div>
                          ))}
                        </div>
                      </div>
                      <div className="combiner-block">
                        <h3>{pairingResult.pairing.companion_crop} variety options</h3>
                        <div className="combiner-variety-list">
                          {pairingResult.companionVarieties.map((row, index) => (
                            <div key={row.variety.id} className="combiner-variety">
                              <span className="combiner-variety-rank">{index + 1}</span>
                              <div>
                                <strong>{row.variety.name}</strong>
                                <span className="small muted">
                                  {row.variety.states.join(", ")} · {row.trait ? `${TRAIT_LABELS[row.trait.type]} ${row.trait.level}` : "stress trait unknown"}
                                </span>
                              </div>
                              <span className="badge badge-neutral">{row.score}</span>
                            </div>
                          ))}
                        </div>
                      </div>
                    </div>

                    <div className="combiner-block">
                      <h3><ShieldAlert size={14} /> Risks to check</h3>
                      <ul className="combiner-list combiner-risks">
                        {pairingResult.risks.map((item) => <li key={item}>{item}</li>)}
                      </ul>
                    </div>

                    <div className="combiner-block combiner-next">
                      <h3>Suggested next step</h3>
                      <p>{pairingResult.nextStep}</p>
                    </div>

                    <div className="combiner-evidence" ref={evidenceRef}>
                      <div className="combiner-evidence-head">
                        <div>
                          <h3>Evidence panel</h3>
                          <p className="small muted">The source supports the crop pairing, not these varieties or this district.</p>
                        </div>
                        <ConfidenceMeter confidence={pairingResult.confidence} />
                      </div>
                      <SourceList evidence={pairingResult.evidence} />
                    </div>

                    <GapList gaps={pairingResult.gaps} title="Gaps and what is missing" />

                    <div className="combiner-actions">
                      {(() => {
                        const id = `${pairingResult.pairing.id}-${region.id}-${season}`;
                        return (
                          <button
                            type="button"
                            className={`btn btn-sm ${isSaved(id) ? "btn-gold" : ""}`}
                            onClick={() => toggleShortlist({
                              id,
                              label: pairingResult.pairing.title,
                              detail: `${season} · ${region.district}, ${region.state}`,
                              mode: "companion",
                            })}
                          >
                            {isSaved(id) ? <BookmarkCheck size={14} /> : <Bookmark size={14} />}
                            {isSaved(id) ? "Saved to shortlist" : "Save to shortlist"}
                          </button>
                        );
                      })()}
                      <button
                        type="button"
                        className="btn btn-sm"
                        onClick={compareCompanion}
                        disabled={compareIds.length >= maxCompare}
                      >
                        <GitCompareArrows size={14} /> Compare varieties
                      </button>
                      <button type="button" className="btn btn-sm" onClick={() => openCombinerReport({ companion: pairingResult })}>
                        <FileText size={14} /> Export PDF
                      </button>
                      <button type="button" className="btn btn-sm" onClick={() => exportCombinerCsv({ companion: pairingResult })}>
                        <Download size={14} /> CSV
                      </button>
                    </div>

                    <AiPanel
                      text={aiText}
                      loading={aiLoading}
                      error={aiError}
                      question={question}
                      setQuestion={setQuestion}
                      onAsk={askAi}
                      language={language}
                      setLanguage={setLanguage}
                    />
                  </div>

                  <aside className="combiner-result-side">
                    <h3>Confidence</h3>
                    <ConfidenceMeter confidence={pairingResult.confidence} />
                    <div className="divider" />
                    <h3>Other sourced options</h3>
                    <div className="combiner-shortlist">
                      {pairOptions.map((option) => (
                        <button
                          key={option.pairing.id}
                          type="button"
                          className={option.pairing.id === pairingResult.pairing.id ? "on" : ""}
                          onClick={() => setPairingId(option.pairing.id)}
                        >
                          <span>{option.pairing.title}</span>
                          <strong>{option.confidence.level}</strong>
                        </button>
                      ))}
                    </div>
                    <div className="divider" />
                    <p className="small muted">
                      Packaged evidence is crop-level. The variety options are scored separately
                      against this region and carry their own gaps.
                    </p>
                  </aside>
                </div>
              </article>
            )}
          </div>
        </div>
      )}

      <section className="combiner-shortlist-card card">
        <div className="chart-head">
          <div>
            <p className="eyebrow">Shortlist</p>
            <h2>Saved combinations</h2>
          </div>
          <span className="badge badge-neutral">{shortlist.length} saved</span>
        </div>
        {shortlist.length ? (
          <div className="combiner-saved-list">
            {shortlist.map((entry) => (
              <div key={entry.id} className="combiner-saved">
                <div>
                  <strong>{entry.label}</strong>
                  <span className="small muted">{entry.detail}</span>
                </div>
                <button type="button" className="btn btn-icon" onClick={() => toggleShortlist(entry)} aria-label={`Remove ${entry.label} from shortlist`}>
                  <X size={14} />
                </button>
              </div>
            ))}
          </div>
        ) : (
          <p className="small muted">Save a pair or pairing to keep it here across visits. This stays in your browser.</p>
        )}
      </section>

      <details className="combiner-matrix card">
        <summary>
          <span><Combine size={16} /> Stored 8×8 cross lookup · instant</span>
          <span className="small muted">64 rice outcomes from the original matrix</span>
        </summary>
        <p className="small muted">
          These stored outcomes are trait-combination records, not inheritance predictions. Tap a
          cell to load it in the combiner.
        </p>
        <div className="table-wrap">
          <table className="data combiner-matrix-table">
            <thead>
              <tr>
                <th>Parent A / B</th>
                {stored.parents.map((parent) => <th key={parent.id}>{parent.name}</th>)}
              </tr>
            </thead>
            <tbody>
              {stored.parents.map((row) => (
                <tr key={row.id}>
                  <th scope="row">{row.name}</th>
                  {stored.parents.map((col) => {
                    const outcome = stored.matrix[row.id][col.id];
                    return (
                      <td key={col.id}>
                        <button
                          type="button"
                          className={`combiner-matrix-cell r-${outcome.rating.toLowerCase()}`}
                          onClick={() => {
                            setMode("cross");
                            setCrop("Rice");
                            setParentA(row.id);
                            setParentB(col.id);
                            resultRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
                          }}
                          aria-label={`${row.name} crossed with ${col.name}: ${outcome.rating}`}
                        >
                          {outcome.rating}
                        </button>
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>

      {demoStep >= 0 && (
        <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label="Seed Combiner demo">
          <div className="combiner-demo">
            <div className="combiner-demo-top">
              <span className="badge badge-estimate">Demo {demoStep + 1} of {DEMO_STEPS.length}</span>
              <button type="button" className="btn btn-icon" onClick={closeDemo} aria-label="Close demo"><X size={16} /></button>
            </div>
            <h2>{DEMO_STEPS[demoStep].title}</h2>
            <p>{DEMO_STEPS[demoStep].body}</p>
            {demoStep === 1 && (
              <p className="combiner-demo-scenario">
                <span><MapPin size={13} /> Alappuzha, Kerala</span>
                <span>Rice</span>
                <span>Salinity</span>
                <span>Salinity + drought</span>
              </p>
            )}
            <div className="combiner-demo-actions">
              <button type="button" className="btn btn-sm" onClick={closeDemo}>Skip</button>
              <button type="button" className="btn btn-primary" onClick={nextDemo}>
                {demoStep === DEMO_STEPS.length - 1 ? "Finish demo" : demoStep === 1 ? "Show the pair" : "Next"}
              </button>
            </div>
          </div>
        </div>
      )}

      <section className="seed-combo-option card">
        <div className="seed-combo-option-head">
          <MapPin size={15} />
          <div>
            <h2>Get the soil and seed-bank answer when you say a crop</h2>
            <p className="small muted">
              Pick a crop — rice, millet, wheat, pulses — and Agro Voice names the soils it grows in, the ICAR seed banks near you, and the evidence behind it, with a one-tap link to the nearest location.
            </p>
          </div>
        </div>
        <div className="seed-combo-option-body">
          <div className="seed-combo-option-col">
            <h3>Say the crop, get the soil and seed bank</h3>
            <ul className="seed-combo-list">
              <li><strong>Rice, millet, wheat, pulses</strong> — Agro Voice answers in your language with the soil families the crop is recorded on.</li>
              <li><strong>Soil fit</strong> — it names the soil and flags the missing trait in the record, so the farmer knows what to verify.</li>
              <li><strong>Nearest ICAR seed bank</strong> — the app lists verified institutes in the district or state, sorted by distance, with a tap-to-open public page.</li>
              <li><strong>Evidence and gaps</strong> — every answer names the source strength, the data gap, and what to check at the Krishi Vigyan Kendra before acting.</li>
            </ul>
          </div>
          <div className="seed-combo-option-col">
            <h3>Two ways to run it</h3>
            <ul className="seed-combo-list">
              <li>Open the Seed Combiner, pick a region and a crop, then ask Agro Voice <em>"which soil fits [crop] near me and what seed bank is closest?"</em></li>
              <li>On the Climate Match map, say a crop and Agro Voice gives you the soil and the nearest verified seed bank, with the matching varieties.</li>
              <li>Voice, text or Hindi: Agro Voice stays in the language you speak, and under 120 spoken words.</li>
            </ul>
            <p className="small muted">
              Prototype data: crop traits and region climate are estimates. The seed bank list is a verified-directory lookup, distances are straight-line city-level approximations.
            </p>
          </div>
        </div>
      </section>

      <section className="seed-combo-geolocation card">
        <div className="seed-combo-geolocation-map">
          <div className="seed-combo-geolocation-head">
            <MapPin size={15} />
            <div>
              <h2>Where you are, in the seed bank map</h2>
              <p className="small muted">Point the assistant at your state or district. Agro Voice shows ICAR institutions within reach, sorted by straight-line distance.</p>
            </div>
          </div>
          <div className="seed-combo-geolocation-body">
            <div className="seed-combo-geolocation-search">
              <input
                type="text"
                placeholder="Search your district, state or ICAR institute…"
                aria-label="Search seed banks by district, state or institution"
              />
              <button type="button" className="btn btn-sm">Search</button>
            </div>
            <div className="seed-combo-geolocation-results">
              <div className="seed-combo-geolocation-item">
                <strong>ICAR-NBPGR, New Delhi</strong>
                <span className="small muted">National genebank · Pusa Campus, New Delhi 110012</span>
                <span className="badge badge-neutral">verified_institution</span>
              </div>
              <div className="seed-combo-geolocation-item">
                <strong>ICAR-NBPGR, Jodhpur</strong>
                <span className="small muted">Regional station · Mandore, Jodhpur 342304, Rajasthan</span>
                <span className="badge badge-neutral">verified_institution</span>
              </div>
              <div className="seed-combo-geolocation-item">
                <strong>ICAR-NBPGR, Hyderabad</strong>
                <span className="small muted">Regional station · Rajendranagar, Hyderabad 500030, Telangana</span>
                <span className="badge badge-neutral">verified_institution</span>
              </div>
              <div className="seed-combo-geolocation-item">
                <strong>ICAR-NRRI, Cuttack</strong>
                <span className="small muted">National rice research institute · Wadaslen, Cuttack 753006, Odisha</span>
                <span className="badge badge-neutral">verified_institution</span>
              </div>
              <div className="seed-combo-geolocation-item">
                <strong>ICAR-IIMR, Hyderabad</strong>
                <span className="small muted">Millets research institute · Rajendranagar, Hyderabad 500030, Telangana</span>
                <span className="badge badge-neutral">verified_institution</span>
              </div>
              <div className="seed-combo-geolocation-item">
                <strong>ICAR-CSSRI, Karnal</strong>
                <span className="small muted">Salinity institute · Zarifa Farm, Kachhwa Road, Karnal 132001, Haryana</span>
                <span className="badge badge-neutral">verified_institution</span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {demoStep >= 0 && (
        <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label="Seed Combiner demo">
          <div className="combiner-demo">
            <div className="combiner-demo-top">
              <span className="badge badge-estimate">Demo {demoStep + 1} of {DEMO_STEPS.length}</span>
              <button type="button" className="btn btn-icon" onClick={closeDemo} aria-label="Close demo"><X size={16} /></button>
            </div>
            <h2>{DEMO_STEPS[demoStep].title}</h2>
            <p>{DEMO_STEPS[demoStep].body}</p>
            {demoStep === 1 && (
              <p className="combiner-demo-scenario">
                <span><MapPin size={13} /> Alappuzha, Kerala</span>
                <span>Rice</span>
                <span>Salinity</span>
                <span>Salinity + drought</span>
              </p>
            )}
            <div className="combiner-demo-actions">
              <button type="button" className="btn btn-sm" onClick={closeDemo}>Skip</button>
              <button type="button" className="btn btn-primary" onClick={nextDemo}>
                {demoStep === DEMO_STEPS.length - 1 ? "Finish demo" : demoStep === 1 ? "Show the pair" : "Next"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
