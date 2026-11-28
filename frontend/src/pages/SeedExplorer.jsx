import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import {
  ArrowUpRight,
  Filter,
  MapPin,
  Search,
  Sprout,
  X,
} from "lucide-react";

import PageHeader from "../components/ui/PageHeader";
import Panel from "../components/ui/Panel";
import Badge from "../components/ui/Badge";
import Note from "../components/ui/Note";
import TiltCard from "../components/ui/TiltCard";
import TraitGrid from "../components/ui/TraitGrid";
import EvidenceBlock from "../components/ui/EvidenceBlock";
import { ErrorState, LoadingRows } from "../components/ui/PageState";
import useApi from "../hooks/useApi";
import { api } from "../api/client";
import "./SeedExplorer.css";

const STRESS_OPTIONS = ["All", "drought", "flood", "salinity", "heat"];
const TOLERANCE_OPTIONS = [
  { value: "", label: "Any recorded level" },
  { value: "high", label: "High tolerance" },
  { value: "moderate", label: "Moderate tolerance" },
  { value: "low", label: "Low tolerance" },
];

export default function SeedExplorer() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [search, setSearch] = useState(searchParams.get("q") || "");
  const [crop, setCrop] = useState("All");
  const [state, setState] = useState("All");
  const [stress, setStress] = useState("All");
  const [minTolerance, setMinTolerance] = useState("");
  const [selected, setSelected] = useState(null);

  const filters = useApi((signal) => api.filters(signal), []);
  const seeds = useApi(
    (signal) =>
      api.seeds(
        {
          q: search,
          crop,
          state,
          stress,
          min_tolerance: minTolerance,
        },
        signal
      ),
    [search, crop, state, stress, minTolerance]
  );
  const detail = useApi(
    (signal) => (selected ? api.seed(selected, signal) : Promise.resolve(null)),
    [selected]
  );

  useEffect(() => {
    const next = new URLSearchParams(searchParams);
    if (search) next.set("q", search);
    else next.delete("q");
    setSearchParams(next, { replace: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [search]);

  const clearFilters = () => {
    setSearch("");
    setCrop("All");
    setState("All");
    setStress("All");
    setMinTolerance("");
  };

  const hasFilters =
    search || crop !== "All" || state !== "All" || stress !== "All" || minTolerance;

  return (
    <div className="page seed-explorer">
      <PageHeader
        eyebrow="Traditional variety database"
        title="Seed explorer"
        description="Search documented landraces and farmers' varieties by crop, state and climate-stress tolerance. Open a record to see its trait profile, compatible soils and the source behind it."
        actions={
          <Badge tone="brand" dot>
            {seeds.data ? `${seeds.data.length} records` : "Loading records"}
          </Badge>
        }
      />

      <Panel className="filter-panel">
        <div className="filter-row">
          <div className="search-field">
            <Search size={16} />
            <input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search by variety, crop, district or state"
              aria-label="Search varieties"
            />
          </div>

          <label className="field compact-field">
            <span>Crop</span>
            <select value={crop} onChange={(event) => setCrop(event.target.value)}>
              <option value="All">All crops</option>
              {(filters.data?.crops || []).map((option) => (
                <option key={option} value={option}>
                  {option}
                </option>
              ))}
            </select>
          </label>

          <label className="field compact-field">
            <span>State</span>
            <select value={state} onChange={(event) => setState(event.target.value)}>
              <option value="All">All states</option>
              {(filters.data?.states || []).map((option) => (
                <option key={option} value={option}>
                  {option}
                </option>
              ))}
            </select>
          </label>
        </div>

        <div className="filter-row filter-row--stress">
          <span className="filter-label">
            <Filter size={14} /> Stress trait
          </span>
          <div className="chip-row">
            {STRESS_OPTIONS.map((option) => (
              <button
                type="button"
                key={option}
                className={`chip ${stress === option ? "is-active" : ""}`}
                onClick={() => setStress(option)}
              >
                {option === "All" ? "Any stress" : option}
              </button>
            ))}
          </div>

          <label className="field compact-field">
            <span>Tolerance</span>
            <select
              value={minTolerance}
              onChange={(event) => setMinTolerance(event.target.value)}
              disabled={stress === "All"}
            >
              {TOLERANCE_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </label>

          {hasFilters && (
            <button type="button" className="btn btn-quiet" onClick={clearFilters}>
              <X size={14} /> Clear
            </button>
          )}
        </div>
      </Panel>

      <div className="explorer-layout">
        <section className="explorer-results">
          {seeds.loading && <LoadingRows rows={4} height={150} />}
          {seeds.error && <ErrorState message={seeds.error} onRetry={seeds.reload} />}

          {seeds.data && seeds.data.length === 0 && (
            <div className="empty">
              <span className="empty-icon">
                <Sprout size={24} />
              </span>
              <h3>No variety matches these filters</h3>
              <p>
                Absence here means this curated dataset has no record, not that the
                variety does not exist. Widen the crop or stress filter, or search a
                different district.
              </p>
              <button type="button" className="btn btn-ghost" onClick={clearFilters}>
                Reset all filters
              </button>
            </div>
          )}

          {seeds.data && seeds.data.length > 0 && (
            <div className="seed-grid scene">
              {seeds.data.map((seed) => (
                <TiltCard
                  as="button"
                  type="button"
                  key={seed.id}
                  intensity={5}
                  className={`seed-card ${
                    selected === seed.id ? "seed-card--active" : ""
                  }`}
                  onClick={() => setSelected(seed.id)}
                >
                  <div className="seed-card__top">
                    <div>
                      <p className="seed-card__crop">
                        {seed.crop} · {seed.category}
                      </p>
                      <h3 className="seed-card__title">{seed.name}</h3>
                      <p className="seed-card__meta">
                        {seed.district}, {seed.state}
                      </p>
                    </div>
                    <Badge evidence={seed.evidence.level}>
                      {seed.evidence.confidence}/100
                    </Badge>
                  </div>

                  <p className="seed-card__description">{seed.description}</p>

                  <div className="seed-card__traits">
                    {Object.entries(seed.traits).map(([name, level]) => (
                      <span key={name} data-level={level}>
                        {name.slice(0, 3)}
                      </span>
                    ))}
                  </div>

                  <div className="seed-card__footer">
                    <span>
                      {seed.soil_types.length} compatible soil
                      {seed.soil_types.length === 1 ? "" : "s"} ·{" "}
                      {seed.evidence.type}
                    </span>
                    <ArrowUpRight size={15} />
                  </div>
                </TiltCard>
              ))}
            </div>
          )}
        </section>

        <aside className="explorer-detail">
          {!selected && (
            <Panel className="detail-placeholder">
              <span className="detail-placeholder__icon">
                <Sprout size={22} />
              </span>
              <h2>Select a variety</h2>
              <p>
                Records include trait tolerances, soils, evidence strength and the
                data gaps that remain. Nothing here is a sowing recommendation on
                its own.
              </p>
            </Panel>
          )}

          {selected && detail.loading && (
            <Panel>
              <LoadingRows rows={3} height={70} />
            </Panel>
          )}

          {selected && detail.error && (
            <Panel>
              <ErrorState message={detail.error} onRetry={detail.reload} />
            </Panel>
          )}

          {selected && detail.data && (
            <Panel className="detail-panel">
              <div className="detail-head">
                <div>
                  <p className="seed-card__crop">
                    {detail.data.crop} · {detail.data.category}
                  </p>
                  <h2>{detail.data.name}</h2>
                  <p className="detail-location">
                    <MapPin size={14} /> {detail.data.district},{" "}
                    {detail.data.state} · {detail.data.agro_climatic_zone}
                  </p>
                </div>
                <button
                  type="button"
                  className="btn btn-quiet"
                  onClick={() => setSelected(null)}
                  aria-label="Close variety details"
                >
                  <X size={16} />
                </button>
              </div>

              <p className="detail-description">{detail.data.description}</p>

              <dl className="detail-facts">
                <div>
                  <dt>Season</dt>
                  <dd>{detail.data.season}</dd>
                </div>
                <div>
                  <dt>Duration</dt>
                  <dd>{detail.data.duration_days} days</dd>
                </div>
                <div>
                  <dt>Grain</dt>
                  <dd>{detail.data.grain_type}</dd>
                </div>
              </dl>

              <h3 className="detail-subtitle">Climate-stress tolerance</h3>
              <TraitGrid traits={detail.data.traits} />

              <h3 className="detail-subtitle">Compatible soils</h3>
              <div className="chip-row">
                {detail.data.soil_types.map((soil) => (
                  <Badge key={soil} tone="neutral">
                    {soil}
                  </Badge>
                ))}
              </div>

              <h3 className="detail-subtitle">Evidence</h3>
              <EvidenceBlock evidence={detail.data.evidence} />
            </Panel>
          )}

          {selected && detail.data && (
            <Note title="Before using this record">
              Confirm the trait against the cited evaluation and the local soil test.
              A recorded tolerance describes behaviour under the study conditions, not
              a guarantee for a specific field season.
            </Note>
          )}
        </aside>
      </div>
    </div>
  );
}
