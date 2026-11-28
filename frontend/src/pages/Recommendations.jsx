import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import {
  Download,
  SlidersHorizontal,
  RotateCcw,
  Info,
  ArrowUpRight,
  Sparkles,
} from "lucide-react";
import {
  CROPS,
  REGIONS,
  TRAIT_LABELS,
  VARIETIES,
} from "../data/index.js";
import { applyWhatIf, rankVarieties } from "../services/scoring.js";
import { exportRecommendationCsv } from "../services/exportReport.js";
import PrototypeBanner from "../components/ui/PrototypeBanner.jsx";
import RecommendationCard from "../components/ui/RecommendationCard.jsx";
import "./Recommendations.css";

const STRESS_CHOICES = ["drought", "flood", "salinity", "heat"];

function salinityToValue(level) {
  return level === "High" ? 80 : level === "Medium" ? 50 : 20;
}

export default function Recommendations() {
  const [regionId, setRegionId] = useState("r05");
  const [crop, setCrop] = useState("Rice");
  const [stress, setStress] = useState("drought");
  const [ready, setReady] = useState(true);

  const region = REGIONS.find((r) => r.id === regionId) || REGIONS[0];

  const [whatIf, setWhatIf] = useState({
    tempDelta: 0,
    rainPct: 0,
    salinity: salinityToValue(region.soil_salinity),
    active: false,
  });

  useEffect(() => {
    setWhatIf({
      tempDelta: 0,
      rainPct: 0,
      salinity: salinityToValue(region.soil_salinity),
      active: false,
    });
  }, [regionId, region.soil_salinity]);

  useEffect(() => {
    setReady(false);
    const timer = setTimeout(() => setReady(true), 160);
    return () => clearTimeout(timer);
  }, [regionId, crop, stress, whatIf]);

  const adjusted = useMemo(() => applyWhatIf(region, whatIf), [region, whatIf]);
  const results = useMemo(
    () => rankVarieties(VARIETIES, region, stress, crop, whatIf),
    [region, crop, stress, whatIf],
  );

  function updateSlider(key, value) {
    setWhatIf((current) => ({ ...current, [key]: Number(value), active: true }));
  }

  function resetSliders() {
    setWhatIf({
      tempDelta: 0,
      rainPct: 0,
      salinity: salinityToValue(region.soil_salinity),
      active: false,
    });
  }

  return (
    <div className="finder-page">
      <div className="page-header">
        <div>
          <p className="eyebrow">Match Finder · full form</p>
          <h1>Compare a district against every record</h1>
          <p>
            Choose any of the 34 climate regions, set the crop and stress, then move the climate
            sliders to see the shortlist re-rank instantly. Every result keeps its evidence and gaps.
          </p>
        </div>
        <div className="page-header-side">
          <span className="badge badge-estimate">Scores are estimates</span>
        </div>
      </div>

      <PrototypeBanner />

      <section className="finder-form card" aria-label="Match settings">
        <div className="finder-fields">
          <label className="field">
            Region
            <select value={regionId} onChange={(event) => setRegionId(event.target.value)}>
              {REGIONS.map((r) => (
                <option key={r.id} value={r.id}>{r.district}, {r.state}</option>
              ))}
            </select>
          </label>
          <label className="field">
            Crop
            <select value={crop} onChange={(event) => setCrop(event.target.value)}>
              <option value="All">All crops</option>
              {CROPS.map((c) => <option key={c} value={c}>{c}</option>)}
            </select>
          </label>
          <div className="field stress-field">
            <span>Climate stress</span>
            <div className="chip-row">
              {STRESS_CHOICES.map((s) => (
                <button
                  key={s}
                  type="button"
                  className={`chip ${stress === s ? "on" : ""}`}
                  aria-pressed={stress === s}
                  onClick={() => setStress(s)}
                >
                  {TRAIT_LABELS[s]}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="finder-sliders">
          <div className="slider-title">
            <span className="control-label"><SlidersHorizontal size={14} /> What-if climate sliders</span>
            <span className="badge badge-estimate">Estimate</span>
            <button type="button" className="btn btn-sm" onClick={resetSliders}>
              <RotateCcw size={12} /> Reset
            </button>
          </div>
          <div className="slider-grid">
            <label className="slider">
              <span>Temperature change <b>{whatIf.tempDelta > 0 ? "+" : ""}{whatIf.tempDelta} °C</b></span>
              <input type="range" min="-2" max="4" step="1" value={whatIf.tempDelta} onChange={(e) => updateSlider("tempDelta", e.target.value)} aria-label="Temperature change" />
            </label>
            <label className="slider">
              <span>Rainfall change <b>{whatIf.rainPct > 0 ? "+" : ""}{whatIf.rainPct}%</b></span>
              <input type="range" min="-40" max="40" step="10" value={whatIf.rainPct} onChange={(e) => updateSlider("rainPct", e.target.value)} aria-label="Rainfall change" />
            </label>
            <label className="slider">
              <span>Expected soil salinity <b>{adjusted.soil_salinity}</b></span>
              <input type="range" min="0" max="100" step="5" value={whatIf.salinity} onChange={(e) => updateSlider("salinity", e.target.value)} aria-label="Expected soil salinity" />
            </label>
          </div>
          <p className="small muted">
            Working values: {adjusted.rainfall_mm} mm rainfall · {adjusted.temp_min_c}–{adjusted.temp_max_c} °C ·{" "}
            {adjusted.soil_type} · salinity {adjusted.soil_salinity}. These are adjusted estimates, not a forecast.
          </p>
        </div>
      </section>

      <section className="finder-results">
        <div className="results-head">
          <div>
            <p className="eyebrow">Live shortlist</p>
            <h2>
              {crop === "All" ? "All crops" : crop} · {TRAIT_LABELS[stress]} · {region.district}
            </h2>
            <p className="small muted">
              {results.length} records scored. Re-ranked automatically when any control changes.
            </p>
          </div>
          <div className="results-actions">
            <Link
              className="btn btn-sm"
              to={`/assistant?region=${region.id}&stress=${stress}${whatIf.active ? "&whatif=1" : ""}`}
            >
              <Sparkles size={13} /> Explain shortlist
            </Link>
            <button
              type="button"
              className="btn btn-sm btn-primary"
              onClick={() => exportRecommendationCsv({ results, region: adjusted, stress, crop, estimate: true })}
              disabled={!results.length}
            >
              <Download size={13} /> Export CSV
            </button>
          </div>
        </div>

        {!ready ? (
          <div className="skeleton-list">
            {[0, 1, 2].map((i) => (
              <div className="card" key={i}>
                <div className="skeleton" style={{ height: 22, width: "40%" }} />
                <div className="skeleton" style={{ height: 12, marginTop: 10, width: "72%" }} />
                <div className="skeleton" style={{ height: 60, marginTop: 12 }} />
              </div>
            ))}
          </div>
        ) : results.length ? (
          <div className="skeleton-list">
            {results.slice(0, 10).map((result, index) => (
              <RecommendationCard
                key={result.variety.id}
                result={result}
                rank={index + 1}
                stress={stress}
                region={adjusted}
              />
            ))}
          </div>
        ) : (
          <div className="empty-state">
            <Info size={26} />
            <strong>No records for this combination</strong>
            <p>Try another crop or stress. A gap in the dataset is itself a finding worth recording.</p>
          </div>
        )}

        <div className="finder-note">
          <Info size={15} />
          <div>
            <strong>Reading the result</strong>
            <p>
              Stress trait 40 · origin climate 25 · soil 15 · evidence 20. The evidence meter and gap
              list are not optional extras: a record with a high match but low evidence should not be
              planted without local verification.
            </p>
          </div>
          <Link to="/climate-match" className="btn btn-sm">
            Open map version <ArrowUpRight size={13} />
          </Link>
        </div>
      </section>
    </div>
  );
}
