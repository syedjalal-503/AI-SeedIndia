import { useState } from "react";
import { Link } from "react-router-dom";
import { Upload, CheckCircle2, ShieldAlert, Database, FileText } from "lucide-react";
import { CROPS, STRESS_TYPES, TRAIT_LABELS, statesList } from "../data/index.js";
import { saveContribution } from "../services/api.js";
import PrototypeBanner from "../components/ui/PrototypeBanner.jsx";
import "./Contribute.css";

const EMPTY = {
  varietyName: "",
  crop: "Rice",
  localNames: "",
  state: "",
  district: "",
  description: "",
  stressTrait: "",
  stressLevel: "Unknown",
  otherTraits: "",
  contributor: "",
  organisation: "",
  contact: "",
  sourceNote: "",
};

export default function Contribute() {
  const [form, setForm] = useState(EMPTY);
  const [submitted, setSubmitted] = useState(null);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  function update(field, value) {
    setForm((current) => ({ ...current, [field]: value }));
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setError("");
    setSaving(true);

    const record = {
      ...form,
      traits: form.stressTrait
        ? [{ type: form.stressTrait, level: form.stressLevel, source: "community" }]
        : [],
      evidence: form.sourceNote
        ? [{ source_name: "Contributor note", source_type: "Farmer-reported", citation: form.sourceNote }]
        : [],
    };

    try {
      const saved = await saveContribution(record);
      setSubmitted(saved || { ...record, id: `local-${Date.now()}` });
      setForm(EMPTY);
    } catch (err) {
      setError(err.message || "Could not submit the record.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="contribute-page">
      <div className="page-header">
        <div>
          <p className="eyebrow">Community data contribution</p>
          <h1>Add a variety from your seed bank or FPO</h1>
          <p>
            Seed banks, farmer producer organisations and researchers can add a local variety. Every
            entry is marked “Community submitted, unverified” until a reviewer attaches a source.
          </p>
        </div>
        <div className="page-header-side">
          <span className="badge badge-community">Community submitted, unverified</span>
        </div>
      </div>

      <PrototypeBanner compact />

      <div className="contribute-layout">
        <section className="card">
          {submitted ? (
            <div className="contribute-success">
              <CheckCircle2 size={40} />
              <h2>Record received</h2>
              <p>
                <strong>{submitted.varietyName}</strong> has been saved as{" "}
                <strong>Community submitted, unverified</strong>. It will not appear in recommendations
                until a reviewer attaches evidence.
              </p>
              <div className="success-meta">
                <span className="badge badge-community">Unverified</span>
                <span className="small muted">ID: {submitted.id}</span>
              </div>
              <div className="success-actions">
                <button type="button" className="btn btn-primary" onClick={() => setSubmitted(null)}>
                  Add another record
                </button>
                <Link className="btn" to="/explorer">Back to explorer</Link>
              </div>
            </div>
          ) : (
            <form className="contribute-form" onSubmit={handleSubmit}>
              <div className="form-row">
                <label className="field">
                  Variety name *
                  <input required value={form.varietyName} onChange={(e) => update("varietyName", e.target.value)} placeholder="e.g. Kala Bhat" />
                </label>
                <label className="field">
                  Crop *
                  <select value={form.crop} onChange={(e) => update("crop", e.target.value)}>
                    {CROPS.map((c) => <option key={c} value={c}>{c}</option>)}
                  </select>
                </label>
                <label className="field">
                  Local names
                  <input value={form.localNames} onChange={(e) => update("localNames", e.target.value)} placeholder="Comma separated" />
                </label>
              </div>

              <div className="form-row">
                <label className="field">
                  State *
                  <select required value={form.state} onChange={(e) => update("state", e.target.value)}>
                    <option value="">Select a state</option>
                    {statesList().map((s) => <option key={s} value={s}>{s}</option>)}
                  </select>
                </label>
                <label className="field">
                  District
                  <input value={form.district} onChange={(e) => update("district", e.target.value)} placeholder="District or block" />
                </label>
                <label className="field">
                  Contributor name *
                  <input required value={form.contributor} onChange={(e) => update("contributor", e.target.value)} placeholder="Your name" />
                </label>
              </div>

              <label className="field">
                Short description
                <textarea value={form.description} onChange={(e) => update("description", e.target.value)} placeholder="What is it used for? How long has it been grown here?" />
              </label>

              <div className="contribute-section">
                <h3>Trait you want to record</h3>
                <p className="small muted">Leave the level as Unknown if you have not tested it. Unknown is useful information.</p>
                <div className="form-row">
                  <label className="field">
                    Stress trait
                    <select value={form.stressTrait} onChange={(e) => update("stressTrait", e.target.value)}>
                      <option value="">Not recording a stress trait</option>
                      {STRESS_TYPES.map((s) => <option key={s} value={s}>{TRAIT_LABELS[s]}</option>)}
                    </select>
                  </label>
                  <label className="field">
                    Level
                    <select value={form.stressLevel} onChange={(e) => update("stressLevel", e.target.value)} disabled={!form.stressTrait}>
                      {["High", "Medium", "Low", "Unknown"].map((l) => <option key={l} value={l}>{l}</option>)}
                    </select>
                  </label>
                  <label className="field">
                    Other traits
                    <input value={form.otherTraits} onChange={(e) => update("otherTraits", e.target.value)} placeholder="e.g. aroma, red kernel" />
                  </label>
                </div>
              </div>

              <div className="form-row">
                <label className="field">
                  Organisation / seed bank
                  <input value={form.organisation} onChange={(e) => update("organisation", e.target.value)} placeholder="Optional" />
                </label>
                <label className="field">
                  Contact
                  <input value={form.contact} onChange={(e) => update("contact", e.target.value)} placeholder="Phone or email (optional)" />
                </label>
              </div>

              <label className="field">
                Your source or note
                <textarea value={form.sourceNote} onChange={(e) => update("sourceNote", e.target.value)} placeholder="Where does this knowledge come from? A farmer, a field observation, a local trial?" />
              </label>

              <label className="checkline">
                <input type="checkbox" required />
                <span>
                  I understand this entry will be published as <strong>Community submitted, unverified</strong>{" "}
                  and must not be used for a recommendation until reviewed.
                </span>
              </label>

              {error && <p className="chat-error" role="alert">{error}</p>}

              <div className="contribute-actions">
                <button type="submit" className="btn btn-primary" disabled={saving}>
                  <Upload size={15} /> {saving ? "Submitting…" : "Submit unverified record"}
                </button>
                <span className="small muted">Stored on the BeejMap backend with a review flag.</span>
              </div>
            </form>
          )}
        </section>

        <aside className="contribute-side stack">
          <div className="card">
            <h2><Database size={17} /> What happens next</h2>
            <ol className="contribute-steps">
              <li>Your record is saved with the status <strong>Community submitted, unverified</strong>.</li>
              <li>A curator checks the name, location and trait claims against NBPGR, PPV&amp;FRA or a local institute.</li>
              <li>Evidence is attached and the strength label is set honestly.</li>
              <li>Only then can the variety appear in a ranked recommendation.</li>
            </ol>
          </div>

          <div className="card">
            <h2><FileText size={17} /> What makes a strong record</h2>
            <ul className="contribute-tips">
              <li>Use the local name first, then any alternate spellings.</li>
              <li>Name the village or block, not just the state.</li>
              <li>Say whether the trait was observed, tested, or reported by another farmer.</li>
              <li>Never guess a level. <strong>Unknown</strong> is a valid answer.</li>
            </ul>
          </div>

          <div className="assistant-guard">
            <ShieldAlert size={14} />
            <p>Contributed records are not automatically trusted, merged or promoted.</p>
          </div>
        </aside>
      </div>
    </div>
  );
}
