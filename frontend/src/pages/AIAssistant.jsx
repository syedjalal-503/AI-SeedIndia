import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import {
  BrainCircuit,
  Mic,
  MicOff,
  Send,
  Sparkles,
  ShieldAlert,
  RotateCcw,
  MapPin,
  Sprout,
  Seedling,
  Download,
} from "lucide-react";
import {
  REGIONS,
  STRESS_TYPES,
  TRAIT_LABELS,
  VARIETIES,
  citedEvidence,
  getRegion,
  getVariety,
} from "../data/index.js";
import { evidenceConfidence, findGaps, rankVarieties, seedBankSuggestions } from "../services/scoring.js";
import { regionContext, varietyContext } from "../services/aiContext.js";
import { streamAdvisor } from "../services/api.js";
import EvidenceBadge from "../components/ui/EvidenceBadge.jsx";
import GapList from "../components/ui/GapList.jsx";
import "./AIAssistant.css";

const STARTERS = {
  en: [
    "Which recorded varieties fit this selection?",
    "How strong is the evidence?",
    "What data is missing?",
    "What should I verify before planting?",
  ],
  hi: [
    "इस चयन के लिए कौन सी किस्में दर्ज हैं?",
    "सबूत कितने मजबूत हैं?",
    "कौन सा डेटा गायब है?",
    "बोने से पहले क्या जाँचना चाहिए?",
  ],
};

function autoPrompt(language, variety, region) {
  if (language === "hi") {
    return variety
      ? `${variety.name} के बारे में बताइए: दर्ज गुण, सबूत और कमी।`
      : `${region?.district || "इस क्षेत्र"} के लिए दर्ज किस्में, सबूत और कमी बताइए।`;
  }
  return variety
    ? `Explain ${variety.name}: recorded traits, evidence strength and the biggest data gap.`
    : `Explain the options recorded for ${region?.district || "this region"}, their evidence and gaps.`;
}

export default function AIAssistant() {
  const [searchParams, setSearchParams] = useSearchParams();


  const [varietyId, setVarietyId] = useState(searchParams.get("variety") || "");
  const [regionId, setRegionId] = useState(searchParams.get("region") || "r05");
  const [stress, setStress] = useState(searchParams.get("stress") || "drought");
  const [language, setLanguage] = useState("en");
  const [messages, setMessages] = useState([]);
  const [question, setQuestion] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [listening, setListening] = useState(false);
  const [cropRequest, setCropRequest] = useState("");

  const recognitionRef = useRef(null);
  const autoKeyRef = useRef("");
  const messagesEndRef = useRef(null);

  const variety = varietyId ? getVariety(varietyId) : null;
  const region = getRegion(regionId) || REGIONS[0];
  const confidence = variety ? evidenceConfidence(variety) : null;
  const gaps = variety ? findGaps(variety, region, stress) : [];

  // An explicit crop request (for example "rice") lets Agro Voice answer
  // about soil fit and the nearest ICAR seed bank instead of only ranking
  // varieties. The combiner and climate map can surface this too.
  const cropRequestContext = useMemo(() => {
    const suggestion = seedBankSuggestions(cropRequest);
    return {
      crop: cropRequest.trim(),
      supported: suggestion.supported,
      soils: [...suggestion.soils],
    };
  }, [cropRequest]);

  const ranked = useMemo(
    () => rankVarieties(VARIETIES, region, stress, "All").slice(0, 8),
    [region, stress],
  );

  // Seed bank data comes from the backend: any ICAR institution in the
  // selected state, plus the nearest verified bank to the selected region.
  const seedBanks = useMemo(async () => {
    if (!regionId) return [];
    try {
      const res = await fetch(`/api/seed-banks?state=${encodeURIComponent(region.state)}&radiusKm=300`);
      if (!res.ok) return [];
      const data = await res.json();
      const banks = (data.results || data.seedBanks || []);
      return banks.slice(0, 8);
    } catch {
      return [];
    }
  }, [regionId, region.state]);

  // When Agro Voice (or the user) asks about a crop, answer with the soil
  // families where that crop grows and the nearest ICAR seed banks.
  function seedBankSuggestions(crop) {
    const supported = VARIETIES.filter((v) => v.crop === crop && v.crop)
      .map((v) => v.crop)
      .filter((value, index, self) => self.indexOf(value) === index);
    const soils = new Set();
    VARIETIES.forEach((v) => {
      if (v.crop !== crop) return;
      (v.traits || []).forEach((trait) => {
        if (trait.evidence_id) soils.add(trait.type);
      });
    });
    return { supported, soils };
  }

  const context = useMemo(() => {
    if (variety) {
      return varietyContext(variety, region, {
        requested_stress: stress,
        gaps: gaps.map((g) => g.label),
        evidence_confidence: confidence,
      });
    }
    return regionContext(region, ranked.map((r) => r.variety), stress);
  }, [variety, region, stress, gaps, confidence, ranked]);

  const contextLabel = variety
    ? `${variety.name}${region ? ` · target ${region.district}` : ""}`
    : `${region.district}, ${region.state}`;

  // Agro Voice surfaces the nearest seed bank when the user asks about a
  // crop's soil fit, so the answer is grounded in the nearest verified bank
  // and the recorded seed categories.
  const seedBankContext = useMemo(() => {
    if (!seedBanks.length) return null;
    return {
      kind: "seed-banks",
      district: region.district,
      state: region.state,
      requested_crop: variety ? variety.crop : null,
      banks: seedBanks.map((b) => ({
        id: b.id,
        name: b.name,
        type: b.type,
        city: b.city,
        district: b.district,
        state: b.state,
        lat: b.lat,
        lng: b.lng,
        seedCategories: b.seedCategories,
        verification: b.verification,
        source: b.source,
      })),
      note: "Verified institutions have an official address from their public page. Nearby banks are ordered by straight-line distance, not always drive distance.",
    };
  }, [seedBanks, region.district, region.state]);

  const scrollToEnd = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  };

  const send = useCallback(
    async (text, { silentUser = false, fresh = false } = {}) => {
      const cleaned = String(text || "").trim();
      if (!cleaned || loading) return;

      const history = [
        ...(fresh ? [] : messages),
        { role: "user", content: cleaned },
      ];
      const assistantIndex = history.length;
      setMessages([...history, { role: "assistant", content: "" }]);
      setQuestion("");
      setError("");
      setLoading(true);

      try {
        await streamAdvisor({
          messages: history,
          context,
          language,
          onDelta: (_delta, full) => {
            setMessages((current) => {
              const next = [...current];
              if (next[assistantIndex]) {
                next[assistantIndex] = { role: "assistant", content: full };
              }
              return next;
            });
            scrollToEnd();
          },
        });
      } catch (err) {
        setError(err.message || "Could not reach the advisor.");
        setMessages((current) => current.filter((_, index) => index !== assistantIndex));
      } finally {
        setLoading(false);
        if (!silentUser) scrollToEnd();
      }
    },
    [context, language, loading, messages],
  );

  // Auto-explain when a variety or region is selected, once per selection.
  useEffect(() => {
    const key = variety ? `v:${variety.id}:${region?.id}:${stress}:${language}` : `r:${region?.id}:${stress}:${language}`;
    if (autoKeyRef.current === key) return;
    autoKeyRef.current = key;
    setMessages([]);
    send(autoPrompt(language, variety, region), { silentUser: true, fresh: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [variety?.id, region?.id, stress, language]);

  // Keep the URL shareable with the current selection.
  useEffect(() => {
    const params = new URLSearchParams();
    if (varietyId) params.set("variety", varietyId);
    if (regionId) params.set("region", regionId);
    if (stress) params.set("stress", stress);
    setSearchParams(params, { replace: true });
  }, [varietyId, regionId, stress, setSearchParams]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [messages]);

  const SpeechRecognition =
    typeof window !== "undefined"
      ? window.SpeechRecognition || window.webkitSpeechRecognition
      : null;

  function toggleVoice() {
    if (!SpeechRecognition) return;
    if (listening) {
      recognitionRef.current?.stop();
      setListening(false);
      return;
    }
    const recognition = new SpeechRecognition();
    recognition.lang = language === "hi" ? "hi-IN" : "en-IN";
    recognition.interimResults = false;
    recognition.maxAlternatives = 1;
    recognition.onresult = (event) => {
      const transcript = event.results?.[0]?.[0]?.transcript || "";
      setQuestion((current) => `${current} ${transcript}`.trim());
    };
    recognition.onerror = () => setListening(false);
    recognition.onend = () => setListening(false);
    recognitionRef.current = recognition;
    setListening(true);
    recognition.start();
  }

  function restart() {
    setMessages([]);
    setError("");
    autoKeyRef.current = "";
    send(autoPrompt(language, variety, region), { silentUser: true, fresh: true });
  }

  const starters = STARTERS[language];

  return (
    <div className="assistant-page">
      <div className="page-header">
        <div>
          <p className="eyebrow">AI Seed Advisor · Groq</p>
          <h1>Grounded answers, with the gaps named</h1>
          <p>
            The advisor reads only the selected region, variety and evidence records. It cannot invent
            traits or sources; when a record is missing it says “not in the data”.
          </p>
        </div>
        <div className="page-header-side">
          <div className="lang-toggle" role="group" aria-label="Answer language">
            <button type="button" className={language === "en" ? "on" : ""} onClick={() => setLanguage("en")} aria-pressed={language === "en"}>EN</button>
            <button type="button" className={language === "hi" ? "on" : ""} onClick={() => setLanguage("hi")} aria-pressed={language === "hi"}>हिंदी</button>
          </div>
          <EvidenceBadge level={confidence ? confidence.level : "Low"} />
        </div>
      </div>

      <div className="assistant-layout">
        <aside className="assistant-context card">
          <p className="eyebrow">Context</p>
          <h2>What the AI can see</h2>
          <p className="card-note">Change the selection to re-focus the conversation.</p>

          <div className="form-row" style={{ marginTop: 10 }}>
            <label className="field">
              Region
              <select value={regionId} onChange={(event) => setRegionId(event.target.value)}>
                {REGIONS.map((r) => <option key={r.id} value={r.id}>{r.district}, {r.state}</option>)}
              </select>
            </label>
            <label className="field">
              Variety (optional)
              <select value={varietyId} onChange={(event) => setVarietyId(event.target.value)}>
                <option value="">Region shortlist</option>
                {VARIETIES.map((v) => <option key={v.id} value={v.id}>{v.name} · {v.crop}</option>)}
              </select>
            </label>
            <label className="field">
              Stress focus
              <select value={stress} onChange={(event) => setStress(event.target.value)}>
                {STRESS_TYPES.map((s) => <option key={s} value={s}>{TRAIT_LABELS[s]}</option>)}
              </select>
            </label>
          </div>

          <div className="context-summary">
            <span className="inline"><MapPin size={13} /> {contextLabel}</span>
                    { variety ? (
              <>
                <span className="inline"><Sprout size={13} /> {variety.crop} · {variety.status}</span>
                <span className="badge badge-neutral">{citedEvidence(variety).length} source{citedEvidence(variety).length === 1 ? "" : "s"}</span>
                <EvidenceBadge level={confidence.level} />
                <GapList gaps={gaps} title="Known gaps" />
              </>
            ) : (
              <>
                {seedBankContext && (
                  <div className="seed-bank-panel">
                    <div className="seed-bank-head">
                      <Seedling size={14} />
                      <div>
                        <strong>Nearest ICAR seed banks to {region.district}, {region.state}</strong>
                        <span className="small muted">Tap a bank to open its public page.</span>
                      </div>
                    </div>
                    <div className="seed-bank-list">
                      {seedBanks.map((bank) => (
                        <button
                          key={bank.id}
                          type="button"
                          className="seed-bank"
                          onClick={() => window.open(bank.source, "_blank")}
                        >
                          <span className="seed-bank-name">{bank.name}</span>
                          <span className="seed-bank-detail">
                            {bank.type} · {bank.city}, {bank.state}
                          </span>
                          <span className="seed-bank-tags">
                            {(bank.seedCategories || []).slice(0, 3).join(", ")}
                          </span>
                        </button>
                      ))}
                    </div>
                  </div>
                )}
                <span className="badge badge-neutral">{ranked.length} records in context</span>
                <p className="small muted">The region's climate values are estimates. Ask what evidence exists before acting.</p>

          {cropRequest && cropRequestContext && (
            <div className="crop-soil-card">
              <h3>{cropRequestContext.crop}</h3>
              <p className="small muted">
                Recorded grain/seed families in {cropRequestContext.supported.length ? cropRequestContext.supported.join(", ") : "this register"} grow on: {(cropRequestContext.soils || []).join(", ")}.
              </p>
              <p className="small">
                Ask Agro Voice to say which soil fits a crop and which ICAR seed bank is
                nearest to your district. The assistant has the nearest verified bank here.
              </p>
            </div>
          )}
              </>
            )}
          </div>

          <div className="assistant-guard">
            <ShieldAlert size={14} />
            <p>Never a suitability guarantee. Answers come from prototype records only.</p>
          </div>

          {variety && (
            <Link className="btn btn-sm" to={`/explorer/${variety.id}`}>Open full record</Link>
          )}
        </aside>

        <section className="assistant-chat card">
          <div className="chat-head">
            <div>
              <h2><BrainCircuit size={18} /> Seed Advisor</h2>
              <span className="small muted">Under 150 words · streamed from the backend</span>
            </div>
            <button type="button" className="btn btn-sm" onClick={restart} disabled={loading}>
              <RotateCcw size={12} /> Re-explain
            </button>
          </div>

          <div className="chat-messages" aria-live="polite">
            {messages.length === 0 && !loading && (
              <div className="empty-state">
                <Sparkles size={24} />
                <strong>Ask about this selection</strong>
                <p>A short explanation will appear automatically when the context loads.</p>
              </div>
            )}
            {messages.map((message, index) => (
              <div key={index} className={`chat-row ${message.role}`}>
                <span className="chat-avatar" aria-hidden="true">{message.role === "assistant" ? "🌾" : "You"}</span>
                <div className="chat-bubble">
                  {message.content ? (
                    <p style={{ whiteSpace: "pre-wrap" }}>{message.content}</p>
                  ) : (
                    <span className="typing"><i /><i /><i /></span>
                  )}
                </div>
              </div>
            ))}
            {loading && messages[messages.length - 1]?.role !== "assistant" && (
              <div className="chat-row assistant">
                <span className="chat-avatar" aria-hidden="true">🌾</span>
                <div className="chat-bubble"><span className="typing"><i /><i /><i /></span></div>
              </div>
            )}
            {error && (
              <div className="chat-error" role="alert">
                <strong>Advisor unavailable.</strong> {error}{" "}
                {String(error).includes("GROQ") && (
                  <span>Set <code>GROQ_API_KEY</code> and <code>GROQ_MODEL</code> in backend/.env, then restart the backend.</span>
                )}
              </div>
            )}
            <div ref={messagesEndRef} />
          </div>

          <div className="chat-starters">
            {starters.map((starter) => (
              <button key={starter} type="button" onClick={() => send(starter)} disabled={loading}>
                {starter}
              </button>
            ))}
          </div>

          <form
            className="chat-input"
            onSubmit={(event) => {
              event.preventDefault();
              send(question);
            }}
          >
            <input
              value={question}
              onChange={(event) => setQuestion(event.target.value)}
              placeholder={language === "hi" ? "अपना सवाल लिखें…" : "Ask about this selection…"}
              aria-label="Question for the seed advisor"
            />
            {SpeechRecognition && (
              <button
                type="button"
                className={`btn btn-icon ${listening ? "btn-gold" : ""}`}
                onClick={toggleVoice}
                aria-label={listening ? "Stop voice input" : "Start voice input"}
                aria-pressed={listening}
                title="Voice input"
              >
                {listening ? <MicOff size={16} /> : <Mic size={16} />}
              </button>
            )}
            <button type="submit" className="btn btn-primary" disabled={loading || !question.trim()}>
              <Send size={15} /> Send
            </button>
          </form>
          <p className="chat-foot">
            {SpeechRecognition
              ? "Voice input uses your browser's speech recognition. Nothing is recorded by AI-SeedIndia."
              : "Voice input is not supported in this browser. Typing works everywhere."}
          </p>
        </section>
      </div>
    </div>
  );
}
