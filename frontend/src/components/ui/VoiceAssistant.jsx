import { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  AlertTriangle,
  Check,
  Copy,
  Keyboard,
  MapPin,
  Mic,
  MicOff,
  RotateCcw,
  Send,
  Sparkles,
  Square,
  Volume2,
  X,
} from "lucide-react";
import {
  COMBINER_STRESS,
  CROPS,
  REGIONS,
  SEASONS,
  TRAIT_LABELS,
  VARIETIES,
} from "../../data/index.js";
import { rankVarieties } from "../../services/scoring.js";
import { comparisonContext } from "../../services/aiContext.js";
import { extractVoiceInput, streamAdvisor } from "../../services/api.js";
import {
  VOICE_LANGUAGES,
  cleanForSpeech,
  createRecognition,
  getVoiceLanguage,
  speakText,
  speechRecognitionSupported,
  speechSynthesisSupported,
  stopSpeaking,
  trimToWords,
  voiceAvailableFor,
} from "../../services/voice.js";
import "./VoiceAssistant.css";

const EVIDENCE_COMMANDS = [
  "evidence", "sources", "source", "saboot", "sabut", "सबूत", "आधार", "ఆధారం",
  "சான்று", "ಸಾಕ್ಷ್ಯ", "തെളിവ്", "पुरावा", "প্রমাণ", "ପ୍ରମାଣ", "ਸਬੂਤ", "પુરાવા",
];
const GAP_COMMANDS = [
  "gaps", "gap", "unknown", "missing", "कमी", "गायब", "अनजान", "లోపం", "இடைவெளி",
  "ಕೊರತೆ", "വിടവ്", "कमतरता", "ঘাটতি", "ଅଭାବ", "ਘਾਟ", "અભાવ",
];
const REPEAT_COMMANDS = ["repeat", "again", "फिर", "दोहराएं", "మళ్ళీ", "மீண்டும்", "ಮತ್ತೆ", "വീണ്ടും", "पुन्हा", "আবার", "ପୁଣି", "ਦੁਬਾਰਾ", "ફરી"];
const STOP_COMMANDS = ["stop", "quiet", "रुको", "బంధించు", "நிறுத்து", "ನಿಲ್ಲಿಸು", "നിർത്തുക", "थांबा", "থাম", "ବନ୍ଦ", "ਰੋਕੋ", "બંધ"];

function matches(text, words) {
  const lower = String(text || "").toLowerCase();
  return words.some((word) => lower.includes(word));
}

function strengthPhrase(result) {
  if (!result) return "No evidence is attached.";
  const strength = result.matchedEvidence?.strength || "Unverified";
  if (strength === "Field-trial verified") return "Field-trial verified.";
  if (strength === "Documented") return "Documented, but not field-trial verified.";
  if (strength === "Farmer-reported") return "Farmer-reported, not field-trial verified.";
  return "Unverified, not field-trial verified.";
}

export default function VoiceAssistant() {
  const navigate = useNavigate();

  const [open, setOpen] = useState(() => {
    if (typeof window === "undefined") return false;
    return new URLSearchParams(window.location.search).get("voice") === "1";
  });
  const [languageCode, setLanguageCode] = useState("en-IN");
  const [listening, setListening] = useState(false);
  const [interim, setInterim] = useState("");
  const [lastHeard, setLastHeard] = useState("");
  const [stage, setStage] = useState("idle");
  const [form, setForm] = useState({
    regionId: "r01",
    crop: "Rice",
    stress: "salinity",
    season: "Kharif",
  });
  const [answer, setAnswer] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [history, setHistory] = useState([]);
  const [typed, setTyped] = useState("");
  const [speaking, setSpeaking] = useState(false);
  const [awaitingCommand, setAwaitingCommand] = useState(false);
  const [copied, setCopied] = useState(false);
  const [voicesTick, setVoicesTick] = useState(0);

  const recognitionRef = useRef(null);
  const finalHandledRef = useRef(false);
  const abortRef = useRef(null);
  const lastDataRef = useRef(null);
  const lastSpokenRef = useRef("");
  const historyEndRef = useRef(null);
  const panelRef = useRef(null);

  const language = getVoiceLanguage(languageCode);
  const recognitionSupported = useMemo(() => speechRecognitionSupported(), []);
  const synthesisSupported = useMemo(() => speechSynthesisSupported(), []);
  const region = REGIONS.find((item) => item.id === form.regionId) || REGIONS[0];

  const hasVoice = useMemo(
    () => (synthesisSupported ? voiceAvailableFor(languageCode) : false),
    [languageCode, synthesisSupported, voicesTick],
  );

  useEffect(() => {
    if (!synthesisSupported) return undefined;
    const onChange = () => setVoicesTick((value) => value + 1);
    window.speechSynthesis.addEventListener?.("voiceschanged", onChange);
    return () => window.speechSynthesis.removeEventListener?.("voiceschanged", onChange);
  }, [synthesisSupported]);

  useEffect(() => {
    if (!open) return undefined;
    const onKey = (event) => {
      if (event.key === "Escape") closePanel();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  useEffect(() => () => {
    recognitionRef.current?.abort?.();
    abortRef.current?.abort?.();
    stopSpeaking();
  }, []);

  useEffect(() => {
    historyEndRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [history]);

  function addHistory(role, text) {
    if (!text) return;
    setHistory((current) => [...current, { role, text }].slice(-12));
  }

  function stopAll() {
    try {
      recognitionRef.current?.stop?.();
    } catch {
      // Recognition may already be stopped.
    }
    setListening(false);
    setInterim("");
    stopSpeaking();
    setSpeaking(false);
    abortRef.current?.abort?.();
    setAwaitingCommand(false);
    setNotice("Stopped.");
  }

  function closePanel() {
    stopAll();
    setOpen(false);
  }

  function startListening() {
    if (listening) {
      recognitionRef.current?.stop?.();
      setListening(false);
      return;
    }
    if (!recognitionSupported) {
      setError(
        "Speech recognition is not available in this browser. Type your question below instead, or open the app in Chrome or Edge on a phone.",
      );
      return;
    }

    setError("");
    setNotice("");
    setInterim("");
    setLastHeard("");
    finalHandledRef.current = false;

    const recognition = createRecognition(languageCode);
    if (!recognition) {
      setError("Speech recognition could not start. Type your question below.");
      return;
    }
    recognitionRef.current = recognition;

    recognition.onstart = () => {
      setListening(true);
      setNotice("");
    };

    recognition.onresult = (event) => {
      let finalText = "";
      let interimText = "";
      for (let i = event.resultIndex; i < event.results.length; i += 1) {
        const piece = event.results[i][0]?.transcript || "";
        if (event.results[i].isFinal) finalText += piece;
        else interimText += piece;
      }
      setInterim(interimText);
      if (finalText.trim() && !finalHandledRef.current) {
        finalHandledRef.current = true;
        setLastHeard(finalText.trim());
        setInterim("");
        handleTranscript(finalText.trim());
      }
    };

    recognition.onerror = (event) => {
      setListening(false);
      if (event.error === "not-allowed" || event.error === "service-not-allowed") {
        setError("Microphone permission was blocked. Allow the microphone or type your question below.");
      } else if (event.error === "no-speech") {
        setNotice("I did not hear anything. Tap the mic and try again.");
      } else if (event.error === "language-not-supported") {
        setError(
          `${language.label} speech recognition is not installed in this browser. Choose another language or type instead.`,
        );
      } else if (event.error === "audio-capture") {
        setError("No microphone was found. Type your question below.");
      } else {
        setError("Voice input was interrupted. You can try again or type your question.");
      }
    };

    recognition.onend = () => setListening(false);

    try {
      recognition.start();
    } catch {
      setError("Speech recognition could not start. Type your question below.");
    }
  }

  async function handleTranscript(text) {
    const cleaned = String(text || "").trim();
    if (!cleaned) return;
    addHistory("user", cleaned);

    if (awaitingCommand) {
      if (matches(cleaned, STOP_COMMANDS)) {
        stopAll();
        return;
      }
      if (matches(cleaned, REPEAT_COMMANDS)) {
        setAwaitingCommand(false);
        speakAnswer(lastSpokenRef.current);
        return;
      }
      if (matches(cleaned, EVIDENCE_COMMANDS)) {
        setAwaitingCommand(false);
        speakEvidence();
        return;
      }
      if (matches(cleaned, GAP_COMMANDS)) {
        setAwaitingCommand(false);
        speakGaps();
        return;
      }
      setAwaitingCommand(false);
    }

    setTyped("");
    setStage("extracting");
    setError("");
    setNotice("");
    try {
      const extracted = await extractVoiceInput({ transcript: cleaned, language: language.groq });
      const matchedRegion = REGIONS.find((item) => item.id === extracted.region_id);
      setForm({
        regionId: matchedRegion?.id || "r01",
        crop: CROPS.includes(extracted.crop) ? extracted.crop : "Rice",
        stress: COMBINER_STRESS.includes(extracted.stress) ? extracted.stress : "salinity",
        season: SEASONS.includes(extracted.season) ? extracted.season : "Kharif",
      });
      setStage("confirm");
      if (!matchedRegion) {
        setNotice(
          "I could not match that place to one of the 34 regions. Choose the nearest district before running.",
        );
      } else {
        setNotice("Check what I heard, then choose where to run it.");
      }
    } catch (err) {
      setStage("error");
      setError(err.message || "I could not understand that. Please try again or type it.");
    }
  }

  function buildContext() {
    const stress = form.stress === "other" ? "drought" : form.stress;
    const results = rankVarieties(VARIETIES, region, stress, form.crop);
    const context = comparisonContext(results, region, stress);
    return {
      results,
      stress,
      region,
      context: {
        ...context,
        requested_crop: form.crop,
        requested_season: form.season,
        spoken_answer: true,
        instruction:
          "Give a short spoken answer of at most 75 words. Name the best option, its evidence strength, and one gap. End with: Say evidence to hear the sources, or gaps to hear what is unknown.",
      },
    };
  }

  function finishAnswer(text, data) {
    const { results, region: target, stress } = data;
    const top = results[0] || null;
    const strength = strengthPhrase(top);
    const evidenceLine = top
      ? `Evidence strength: ${top.variety.name} is ${strength}`
      : "No matching variety has evidence attached.";
    const display = `${cleanForSpeech(text) || "No answer was returned."}\n\n${evidenceLine}`;
    const spokenBody = trimToWords(text || "No answer was returned.", 78);
    const spoken = `${spokenBody} ${evidenceLine} Say evidence to hear the sources, or gaps to hear what is unknown.`;

    setAnswer(display);
    setStage("answer");
    setAwaitingCommand(true);
    lastDataRef.current = { ...data, top };
    lastSpokenRef.current = spoken;
    addHistory("assistant", display);
    speakAnswer(spoken);

    if (!results.length) {
      setNotice("No variety records matched that crop and stress. Try another crop or read the gaps.");
    } else if (target.source_type === "Estimate") {
      setNotice("Climate values for this district are estimates, not station records.");
    } else if (stress) {
      setNotice("");
    }
  }

  async function run(mode) {
    const stress = form.stress === "other" ? "drought" : form.stress;
    const params = new URLSearchParams({
      region: form.regionId,
      crop: form.crop,
      stress,
    });
    if (mode === "combiner") {
      params.set("mode", "cross");
      navigate(`/combiner?${params.toString()}`);
    } else {
      navigate(`/climate-match?${params.toString()}`);
    }

    setStage("answering");
    setAnswer("");
    setError("");
    setAwaitingCommand(false);

    const data = buildContext();
    lastDataRef.current = data;

    if (!data.results.length) {
      finishAnswer(
        `No ${form.crop.toLowerCase()} records match ${TRAIT_LABELS[stress]?.toLowerCase() || stress} in ${region.district}. The data contains a gap here.`,
        data,
      );
      return;
    }

    abortRef.current?.abort?.();
    const controller = new AbortController();
    abortRef.current = controller;
    let full = "";

    try {
      await streamAdvisor({
        messages: [
          {
            role: "user",
            content:
              "Give a short spoken recommendation for this field. Use only the supplied records. Name the best option, say how strong its evidence is, and name one gap. Do not invent yield or performance.",
          },
        ],
        context: data.context,
        language: language.groq,
        signal: controller.signal,
        onDelta: (_delta, next) => {
          full = next;
          setAnswer(cleanForSpeech(next));
        },
      });
      finishAnswer(full, data);
    } catch (err) {
      if (err.name === "AbortError") return;
      setStage("error");
      setError(err.message || "The voice answer could not be generated. Please try again.");
    }
  }

  function speakAnswer(text) {
    if (!text) return;
    stopSpeaking();
    const started = speakText(text, languageCode, {
      onEnd: () => setSpeaking(false),
      onError: () => {
        setSpeaking(false);
        setNotice("Spoken output was interrupted. The text answer is still above.");
      },
    });
    if (!started) {
      setSpeaking(false);
      setNotice("This browser cannot speak answers. The text is shown above.");
      return;
    }
    setSpeaking(true);
    if (!hasVoice) {
      setNotice(`No ${language.label} voice is installed in this browser; the answer is shown as text.`);
    }
  }

  function speakEvidence() {
    const data = lastDataRef.current;
    const results = data?.results?.slice(0, 3) || [];
    const lines = [];
    for (const result of results) {
      const evidence = (result.variety.evidence || []).find((item) => item.id === result.trait?.evidence_id) ||
        (result.variety.evidence || [])[0];
      if (evidence) {
        lines.push(
          `${result.variety.name}: ${evidence.source_name}, ${evidence.source_type}, ${evidence.year || "year not recorded"}, ${evidence.strength}.`,
        );
      } else {
        lines.push(`${result.variety.name}: no source attached.`);
      }
    }
    if (!lines.length) {
      const empty = "There is no evidence in the data for this selection.";
      addHistory("assistant", empty);
      speakAnswer(empty);
      return;
    }
    const text = `Evidence for the top options. ${lines.join(" ")} Field-trial verification is still missing. Say gaps to hear what is unknown.`;
    addHistory("assistant", text);
    setAnswer(text);
    setAwaitingCommand(true);
    speakAnswer(text);
  }

  function speakGaps() {
    const data = lastDataRef.current;
    if (!data) {
      speakAnswer("Ask a question first, then say gaps.");
      return;
    }
    const labels = new Set();
    for (const result of data.results.slice(0, 3)) {
      for (const gap of result.gaps || []) labels.add(gap.label);
    }
    labels.add("No cross or pairing trial at this location is attached.");
    const spoken = [...labels].slice(0, 6).join(" ");
    const text = `What is unknown. ${spoken} Say evidence to hear the sources, or repeat to hear the answer again.`;
    addHistory("assistant", text);
    setAnswer(text);
    setAwaitingCommand(true);
    speakAnswer(text);
  }

  function copyHistory() {
    if (!history.length) return;
    const text = history
      .map((item) => `${item.role === "user" ? "You" : "Beej Saathi"}: ${item.text}`)
      .join("\n\n");
    const done = () => {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    };
    if (navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(text).then(done).catch(() => setCopied(false));
    } else {
      const area = document.createElement("textarea");
      area.value = text;
      document.body.appendChild(area);
      area.select();
      document.execCommand("copy");
      area.remove();
      done();
    }
  }

  const stageLabel =
    stage === "extracting"
      ? "Understanding your question…"
      : stage === "answering"
        ? "Preparing a spoken answer…"
        : stage === "confirm"
          ? "Check the inputs"
          : stage === "answer"
            ? "Answer ready"
            : "Tap the microphone and speak";

  return (
    <>
      {!open && (
        <button type="button" className="voice-fab" onClick={() => setOpen(true)} aria-label="Open Beej Saathi voice assistant">
          <span className="voice-fab-icon"><Mic size={18} /></span>
          <span className="voice-fab-text"><strong>Beej Saathi</strong><small>Speak in your language</small></span>
        </button>
      )}

      {open && (
        <div className="voice-backdrop" onClick={closePanel}>
          <aside
            className="voice-panel"
            role="dialog"
            aria-modal="true"
            aria-label="Beej Saathi voice assistant"
            ref={panelRef}
            onClick={(event) => event.stopPropagation()}
          >
            <div className="voice-head">
              <div>
                <p className="eyebrow">Voice Seed Assistant</p>
                <h2>Beej Saathi</h2>
                <p className="small muted">Speak. Confirm. Hear the evidence.</p>
              </div>
              <button type="button" className="btn btn-icon" onClick={closePanel} aria-label="Close voice assistant">
                <X size={17} />
              </button>
            </div>

            <label className="field voice-language">
              Language
              <select
                value={languageCode}
                onChange={(event) => {
                  stopAll();
                  setLanguageCode(event.target.value);
                  setNotice("");
                }}
              >
                {VOICE_LANGUAGES.map((item) => (
                  <option key={item.code} value={item.code}>
                    {item.native} · {item.label}
                  </option>
                ))}
              </select>
            </label>

            {!recognitionSupported && (
              <p className="voice-warning" role="alert">
                <AlertTriangle size={15} />
                Speech recognition is not supported in this browser. Type below; the assistant still replies with text and can speak if a voice is installed.
              </p>
            )}
            {recognitionSupported && !hasVoice && (
              <p className="voice-warning">
                <Volume2 size={15} />
                No {language.label} speech voice is installed. Answers will appear as text; you can still speak your question.
              </p>
            )}

            <div className="voice-mic-wrap">
              <button
                type="button"
                className={`voice-mic ${listening ? "listening" : ""}`}
                onClick={startListening}
                disabled={!recognitionSupported && !listening}
                aria-pressed={listening}
                aria-label={listening ? "Stop listening" : "Start speaking"}
              >
                {listening ? <MicOff size={30} /> : <Mic size={30} />}
                <span>{listening ? "Listening… tap to stop" : "Tap and speak"}</span>
              </button>
              <p className="voice-stage" aria-live="polite">{stageLabel}</p>
              {listening && (
                <div className="voice-live" aria-live="polite">
                  <span className="voice-live-dot" />
                  {interim || "Listening…"}
                </div>
              )}
            </div>

            {notice && <p className="voice-notice">{notice}</p>}
            {error && <p className="voice-error" role="alert">{error}</p>}

            {stage === "confirm" && (
              <section className="voice-confirm" aria-label="Confirm extracted inputs">
                <h3><Sparkles size={14} /> What I heard</h3>
                <p className="voice-heard">{lastHeard}</p>
                <div className="voice-form-grid">
                  <label className="field">
                    Region
                    <select
                      value={form.regionId}
                      onChange={(event) => setForm((current) => ({ ...current, regionId: event.target.value }))}
                    >
                      {REGIONS.map((item) => (
                        <option key={item.id} value={item.id}>{item.district}, {item.state}</option>
                      ))}
                    </select>
                  </label>
                  <label className="field">
                    Crop
                    <select
                      value={form.crop}
                      onChange={(event) => setForm((current) => ({ ...current, crop: event.target.value }))}
                    >
                      {CROPS.map((item) => <option key={item} value={item}>{item}</option>)}
                    </select>
                  </label>
                  <label className="field">
                    Stress
                    <select
                      value={form.stress}
                      onChange={(event) => setForm((current) => ({ ...current, stress: event.target.value }))}
                    >
                      {COMBINER_STRESS.map((item) => (
                        <option key={item} value={item}>{item === "other" ? "Other" : TRAIT_LABELS[item]}</option>
                      ))}
                    </select>
                  </label>
                  <label className="field">
                    Season
                    <select
                      value={form.season}
                      onChange={(event) => setForm((current) => ({ ...current, season: event.target.value }))}
                    >
                      {SEASONS.map((item) => <option key={item} value={item}>{item}</option>)}
                    </select>
                  </label>
                </div>
                <div className="voice-actions">
                  <button type="button" className="btn btn-sm" onClick={() => run("climate")}>
                    <MapPin size={14} /> Run Climate Map
                  </button>
                  <button type="button" className="btn btn-sm btn-primary" onClick={() => run("combiner")}>
                    <Sparkles size={14} /> Run Seed Combiner
                  </button>
                </div>
              </section>
            )}

            {(stage === "answering" || stage === "answer") && (
              <section className="voice-answer" aria-live="polite">
                <div className="voice-answer-head">
                  <h3><Volume2 size={14} /> {stage === "answering" ? "Answer" : "Spoken answer"}</h3>
                  {stage === "answering" ? (
                    <span className="inline">
                      <span className="voice-typing"><i /><i /><i /></span>
                      <button type="button" className="btn btn-sm" onClick={stopAll}><Square size={11} /> Stop</button>
                    </span>
                  ) : null}
                </div>
                <p>{answer}</p>
                {stage === "answer" && (
                  <>
                    <div className="voice-actions">
                      <button type="button" className="btn btn-sm" onClick={() => speakAnswer(lastSpokenRef.current)}>
                        <RotateCcw size={13} /> Repeat
                      </button>
                      <button type="button" className="btn btn-sm" onClick={stopAll}>
                        <Square size={12} /> Stop
                      </button>
                      <button type="button" className="btn btn-sm" onClick={speakEvidence}>
                        Hear evidence
                      </button>
                      <button type="button" className="btn btn-sm" onClick={speakGaps}>
                        Hear gaps
                      </button>
                    </div>
                    <p className="small muted">
                      Tap the mic and say “evidence” or “gaps”. The answer uses only the app data.
                    </p>
                  </>
                )}
              </section>
            )}

            {stage === "error" && (
              <div className="voice-error-box">
                <AlertTriangle size={16} />
                <div>
                  <strong>I could not complete that.</strong>
                  <p>Try again, or type the question below. You can also open the Seed Combiner directly.</p>
                </div>
              </div>
            )}

            <form
              className="voice-type"
              onSubmit={(event) => {
                event.preventDefault();
                if (typed.trim()) handleTranscript(typed.trim());
              }}
            >
              <label className="field">
                <span className="inline"><Keyboard size={13} /> Or type your question</span>
                <textarea
                  value={typed}
                  onChange={(event) => setTyped(event.target.value)}
                  placeholder="My field in the Sundarbans has salty soil and I grow rice. What seed should I use?"
                  rows={3}
                  aria-label="Type your question for Beej Saathi"
                />
              </label>
              <button type="submit" className="btn btn-sm btn-primary" disabled={!typed.trim() || stage === "extracting"}>
                <Send size={13} /> Ask
              </button>
            </form>

            {history.length > 0 && (
              <section className="voice-history" aria-label="Conversation history">
                <div className="voice-history-head">
                  <h3>Conversation</h3>
                  <button type="button" className="btn btn-sm" onClick={copyHistory}>
                    {copied ? <Check size={13} /> : <Copy size={13} />} {copied ? "Copied" : "Copy"}
                  </button>
                </div>
                <div className="voice-history-list">
                  {history.map((item, index) => (
                    <div key={`${item.role}-${index}`} className={`voice-history-row ${item.role}`}>
                      <strong>{item.role === "user" ? "You" : "Beej Saathi"}</strong>
                      <p>{item.text}</p>
                    </div>
                  ))}
                  <div ref={historyEndRef} />
                </div>
              </section>
            )}

            <p className="voice-foot">
              Microphone audio is handled by your browser. AI-SeedIndia stores only the transcript in this
              session; copying is manual. Spoken answers stop when you close this panel.
              {!synthesisSupported && " Speech output is not supported in this browser."}
            </p>
          </aside>
        </div>
      )}
    </>
  );
}
