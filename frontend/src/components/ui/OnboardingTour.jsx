import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Combine, FileCheck2, Map, Sprout, X } from "lucide-react";

const STORAGE_KEY = "ai-seed-india-tour-v1";

const STEPS = [
  {
    icon: Sprout,
    eyebrow: "Welcome",
    title: "Seeds matched to stress, with the proof attached",
    body: "AI-SeedIndia links traditional Indian varieties to climate-stressed districts. Every screen shows evidence and gaps together — no score appears without its sources.",
  },
  {
    icon: Combine,
    eyebrow: "Step 1 · the main tool",
    title: "Start in the Seed Combiner",
    body: "Cross two varieties for a breeding lead, or pair two crops for an intercrop or rotation. Choose your region, stress and wanted traits, then ask for the best pair.",
  },
  {
    icon: FileCheck2,
    eyebrow: "Step 2 · read honestly",
    title: "Evidence, gaps and “how sure are we?”",
    body: "Each result carries a score breakdown, a confidence meter, a source list and a plain gap list. Missing data stays Unknown. Climate values are labelled Estimate until real IMD/NBSS&LUP data is attached.",
  },
  {
    icon: Map,
    eyebrow: "Step 3 · go wider",
    title: "Map a district or switch view",
    body: "Use the Climate Map for a ranked shortlist, or the Variety Explorer for the full register. Farmer view simplifies the language; Researcher view exposes tables, scores and citations.",
  },
];

export default function OnboardingTour() {
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [step, setStep] = useState(0);

  useEffect(() => {
    // Demo mode is already a guided tour; do not stack the onboarding over it.
    const params = new URLSearchParams(window.location.search);
    if (params.get("demo") === "1" || params.get("voice") === "1") return undefined;
    let seen = false;
    try {
      seen = localStorage.getItem(STORAGE_KEY) === "done";
    } catch {
      seen = false;
    }
    if (seen) return undefined;
    const timer = setTimeout(() => setOpen(true), 700);
    return () => clearTimeout(timer);
  }, []);

  useEffect(() => {
    if (!open) return undefined;
    const onKey = (event) => {
      if (event.key === "Escape") finish(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  function finish(goToCombiner = false) {
    try {
      localStorage.setItem(STORAGE_KEY, "done");
    } catch {
      // Storage may be unavailable in private mode; closing still works.
    }
    setOpen(false);
    if (goToCombiner) navigate("/combiner");
  }

  if (!open) return null;
  const current = STEPS[step];
  const Icon = current.icon;
  const last = step === STEPS.length - 1;

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label="Welcome to AI-SeedIndia">
      <div className="tour-card">
        <div className="tour-top">
          <span className="badge badge-status">{current.eyebrow}</span>
          <button type="button" className="btn btn-icon" onClick={() => finish(false)} aria-label="Skip tour">
            <X size={16} />
          </button>
        </div>
        <div className="tour-icon"><Icon size={24} /></div>
        <h2>{current.title}</h2>
        <p>{current.body}</p>
        <div className="tour-dots" aria-hidden="true">
          {STEPS.map((item, index) => (
            <span key={item.title} className={index === step ? "on" : ""} />
          ))}
        </div>
        <div className="tour-actions">
          <button type="button" className="btn btn-sm" onClick={() => finish(false)}>Skip</button>
          {step > 0 && (
            <button type="button" className="btn btn-sm" onClick={() => setStep((value) => value - 1)}>Back</button>
          )}
          <button
            type="button"
            className="btn btn-sm btn-primary"
            onClick={() => (last ? finish(true) : setStep((value) => value + 1))}
          >
            {last ? "Open Seed Combiner" : "Next"}
          </button>
        </div>
      </div>
    </div>
  );
}
