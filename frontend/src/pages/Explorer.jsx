import { useMemo, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import {
  Search,
  X,
  MapPin,
  GitCompareArrows,
  ArrowUpRight,
  Filter,
  Sprout,
} from "lucide-react";
import {
  CROPS,
  STRENGTHS,
  STRESS_TYPES,
  TRAIT_LABELS,
  VARIETIES,
  citedEvidence,
  evidenceForTrait,
  getVariety,
} from "../data/index.js";
import { evidenceConfidence, findGaps } from "../services/scoring.js";
import { useApp } from "../context/AppContext.jsx";
import EvidenceBadge from "../components/ui/EvidenceBadge.jsx";
import ConfidenceMeter from "../components/ui/ConfidenceMeter.jsx";
import GapList from "../components/ui/GapList.jsx";
import SourceList from "../components/ui/SourceList.jsx";
import TraitTags from "../components/ui/TraitTags.jsx";
import "./Explorer.css";

function strongestStrength(variety) {
  const order = STRENGTHS;
  const strengths = (variety.evidence || []).map((e) => e.strength);
  return [...order].reverse().find((s) => strengths.includes(s)) || "Unverified";
}

function DetailPanel({ variety, onClose }) {
  const navigate = useNavigate();
  const { compareIds, toggleCompare, maxCompare } = useApp();
  const confidence = evidenceConfidence(variety);
  const evidence = citedEvidence(variety);
  const gaps = findGaps(variety);
  const compared = compareIds.includes(variety.id);

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label={`${variety.name} record`} onClick={onClose}>
      <div className="modal explorer-detail" onClick={(event) => event.stopPropagation()}>
        <div className="modal-head">
          <div>
            <p className="eyebrow">{variety.crop} · {variety.status}</p>
            <h2>{variety.name}</h2>
            <p className="small muted">
              {variety.states.join(", ")} · {variety.districts.join(", ")}
            </p>
          </div>
          <button type="button" className="btn btn-icon" onClick={onClose} aria-label="Close record">
            <X size={18} />
          </button>
        </div>

        <p className="detail-description">{variety.description}</p>
        {variety.stress_data_status && (
          <p className="badge badge-low">Flagged: {variety.stress_data_status}</p>
        )}
        {variety.data_note && <p className="small muted">{variety.data_note}</p>}
        {variety.local_names?.length > 0 && (
          <p className="small muted">Local names: {variety.local_names.join(", ")}</p>
        )}

        <div className="detail-grid">
          <div className="stack">
            <ConfidenceMeter confidence={confidence} />
            <GapList gaps={gaps} />
            <div>
              <h3 className="detail-subhead">Trait records</h3>
              <div className="table-wrap">
                <table className="data">
                  <thead>
                    <tr><th>Trait</th><th>Level</th><th>Evidence</th></tr>
                  </thead>
                  <tbody>
                    {variety.traits.map((trait) => {
                      const ev = evidenceForTrait(variety, trait);
                      return (
                        <tr key={trait.type}>
                          <td>{TRAIT_LABELS[trait.type] || trait.type}</td>
                          <td>
                            <span className={`badge ${trait.level === "Unknown" ? "badge-neutral" : trait.level === "High" ? "badge-high" : "badge-medium"}`}>
                              {trait.level}
                            </span>
                          </td>
                          <td className="small">
                            {ev ? `${ev.strength} · ${ev.source_type}` : "No evidence attached"}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
            <SourceList evidence={evidence} />
          </div>

          <aside className="detail-side">
            <EvidenceBadge level={confidence.level} />
            <TraitTags traits={variety.traits} limit={10} />
            <div className="detail-actions">
              <button
                type="button"
                className={`btn btn-sm ${compared ? "btn-gold" : ""}`}
                onClick={() => toggleCompare(variety.id)}
                disabled={!compared && compareIds.length >= maxCompare}
              >
                <GitCompareArrows size={13} /> {compared ? "In compare" : "Add to compare"}
              </button>
              <Link className="btn btn-sm" to={`/assistant?variety=${variety.id}`}>
                Ask the advisor <ArrowUpRight size={13} />
              </Link>
              <button type="button" className="btn btn-sm" onClick={() => navigate("/explorer")}>
                Back to list
              </button>
            </div>
            <p className="small muted">
              Evidence is labelled by strength. “Documented” does not mean field-trial verified.
            </p>
          </aside>
        </div>
      </div>
    </div>
  );
}

export default function Explorer() {
  const { varietyId } = useParams();
  const navigate = useNavigate();
  const { compareIds, toggleCompare, maxCompare } = useApp();

  const [search, setSearch] = useState("");
  const [crop, setCrop] = useState("All");
  const [state, setState] = useState("All");
  const [stress, setStress] = useState("All");
  const [strength, setStrength] = useState("All");

  const selected = varietyId ? getVariety(varietyId) : null;
  const varietyStates = useMemo(
    () => [...new Set(VARIETIES.flatMap((v) => v.states))].sort(),
    [],
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return VARIETIES.filter((variety) => {
      if (crop !== "All" && variety.crop !== crop) return false;
      if (state !== "All" && !variety.states.includes(state)) return false;
      if (stress !== "All") {
        const trait = variety.traits.find((t) => t.type === stress);
        if (!trait || trait.level === "Unknown") return false;
      }
      if (strength !== "All" && strongestStrength(variety) !== strength) return false;
      if (!q) return true;
      const haystack = [
        variety.name,
        variety.crop,
        variety.description,
        ...(variety.local_names || []),
        ...(variety.states || []),
        ...(variety.districts || []),
        ...(variety.traits || []).map((t) => `${t.type} ${t.level}`),
      ]
        .join(" ")
        .toLowerCase();
      return haystack.includes(q);
    });
  }, [search, crop, state, stress, strength]);

  function resetFilters() {
    setSearch("");
    setCrop("All");
    setState("All");
    setStress("All");
    setStrength("All");
  }

  return (
    <div className="explorer-page">
      <div className="page-header">
        <div>
          <p className="eyebrow">Variety Explorer</p>
          <h1>Search the traditional variety register</h1>
          <p>
            Filter by crop, state, recorded stress tolerance and evidence strength. Open a record to
            see its sources and exactly what data is missing.
          </p>
        </div>
        <div className="page-header-side">
          <span className="badge badge-neutral">{VARIETIES.length} records</span>
        </div>
      </div>

      <section className="explorer-filters card" aria-label="Search and filters">
        <label className="field search-field">
          <span className="sr-only">Search varieties</span>
          <span className="search-input-wrap">
            <Search size={15} aria-hidden="true" />
            <input
              type="search"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search name, local name, district, trait…"
            />
            {search && (
              <button type="button" className="clear-search" onClick={() => setSearch("")} aria-label="Clear search">
                <X size={14} />
              </button>
            )}
          </span>
        </label>

        <div className="filter-row">
          <label className="field">
            Crop
            <select value={crop} onChange={(event) => setCrop(event.target.value)}>
              <option value="All">All crops</option>
              {CROPS.map((c) => <option key={c} value={c}>{c}</option>)}
            </select>
          </label>
          <label className="field">
            State
            <select value={state} onChange={(event) => setState(event.target.value)}>
              <option value="All">All states</option>
              {varietyStates.map((s) => <option key={s} value={s}>{s}</option>)}
            </select>
          </label>
          <label className="field">
            Stress trait
            <select value={stress} onChange={(event) => setStress(event.target.value)}>
              <option value="All">Any trait</option>
              {STRESS_TYPES.map((s) => <option key={s} value={s}>{TRAIT_LABELS[s]}</option>)}
            </select>
          </label>
          <label className="field">
            Evidence strength
            <select value={strength} onChange={(event) => setStrength(event.target.value)}>
              <option value="All">Any strength</option>
              <option value="Documented">Documented</option>
              <option value="Farmer-reported">Farmer-reported</option>
              <option value="Unverified">Unverified only</option>
            </select>
          </label>
          <button type="button" className="btn btn-sm reset-btn" onClick={resetFilters}>
            <Filter size={13} /> Reset filters
          </button>
        </div>
      </section>

      <div className="explorer-meta">
        <span>
          <strong>{filtered.length}</strong> of {VARIETIES.length} records match
        </span>
        <span className="small muted">Updates as you type. No page reload.</span>
      </div>

      {filtered.length ? (
        <div className="variety-grid">
          {filtered.map((variety) => {
            const confidence = evidenceConfidence(variety);
            const compared = compareIds.includes(variety.id);
            return (
              <article className="variety-card card" key={variety.id}>
                <div className="variety-card-top">
                  <div>
                    <h3>{variety.name}</h3>
                    <p className="small muted">{variety.crop} · {variety.states.join(", ")}</p>
                  </div>
                  <EvidenceBadge level={confidence.level} showLabel={false} />
                </div>

                <p className="variety-desc">{variety.description}</p>
                <TraitTags traits={variety.traits} limit={5} />

                <div className="variety-meta">
                  <span className={`badge ${variety.status === "Registered" ? "badge-status" : "badge-neutral"}`}>
                    {variety.status}
                  </span>
                  {variety.stress_data_status && (
                    <span className="badge badge-low">No stress rating</span>
                  )}
                  <span className="small muted inline"><MapPin size={11} /> {variety.districts[0]}</span>
                  <span className="small muted">{citedEvidence(variety).length} source{citedEvidence(variety).length === 1 ? "" : "s"}</span>
                  <span className="small muted">{findGaps(variety).length} gap{findGaps(variety).length === 1 ? "" : "s"}</span>
                </div>

                <div className="variety-actions">
                  <button type="button" className="btn btn-sm btn-primary" onClick={() => navigate(`/explorer/${variety.id}`)}>
                    Open record
                  </button>
                  <button
                    type="button"
                    className={`btn btn-sm ${compared ? "btn-gold" : ""}`}
                    onClick={() => toggleCompare(variety.id)}
                    disabled={!compared && compareIds.length >= maxCompare}
                    aria-pressed={compared}
                  >
                    <GitCompareArrows size={13} /> {compared ? "Compared" : "Compare"}
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      ) : (
        <div className="empty-state">
          <Sprout size={28} />
          <strong>No records match these filters</strong>
          <p>Try clearing a filter. If a trait is unknown in the data, it is not shown as tolerant.</p>
          <button type="button" className="btn btn-sm" onClick={resetFilters}>Reset filters</button>
        </div>
      )}

      {selected && <DetailPanel variety={selected} onClose={() => navigate("/explorer")} />}
    </div>
  );
}
