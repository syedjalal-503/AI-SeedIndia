import { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { MapContainer, TileLayer, CircleMarker, Popup, useMap } from "react-leaflet";
import "leaflet/dist/leaflet.css";
import {
  MapPin,
  Droplets,
  Sun,
  Waves,
  ThermometerSun,
  Download,
  SlidersHorizontal,
  RotateCcw,
  Info,
  Search,
} from "lucide-react";
import {
  CROPS,
  REGIONS,
  STRESS_TYPES,
  TRAIT_LABELS,
  VARIETIES,
} from "../data/index.js";
import { applyWhatIf, rankVarieties } from "../services/scoring.js";
import { exportRecommendationCsv } from "../services/exportReport.js";
import RecommendationCard from "../components/ui/RecommendationCard.jsx";
import "./ClimateMatch.css";

const STRESS_ICONS = {
  drought: Sun,
  flood: Waves,
  salinity: Droplets,
  heat: ThermometerSun,
};

const RISK_COLORS = { High: "#a8442f", Medium: "#c99a3b", Low: "#2f7450" };

function riskFor(region, stress) {
  if (stress === "salinity") return region.soil_salinity;
  if (stress === "flood") return region.flood_risk;
  if (stress === "drought" || stress === "heat") return region.drought_risk;
  return region.drought_risk;
}

function salinityToValue(level) {
  return level === "High" ? 80 : level === "Medium" ? 50 : 20;
}

function MapFocus({ region }) {
  const map = useMap();
  useEffect(() => {
    if (region) map.flyTo([region.lat, region.lng], 6, { duration: 0.6 });
  }, [region, map]);
  return null;
}

export default function ClimateMatch() {
  const [searchParams] = useSearchParams();
  const [regionId, setRegionId] = useState("r01");
  const [stress, setStress] = useState("salinity");
  const [crop, setCrop] = useState("Rice");
  const [ready, setReady] = useState(true);

  // Voice extraction and shared links can preselect the map inputs.
  useEffect(() => {
    const nextRegion = searchParams.get("region");
    const nextCrop = searchParams.get("crop");
    const nextStress = searchParams.get("stress");
    if (nextRegion && REGIONS.some((item) => item.id === nextRegion)) setRegionId(nextRegion);
    if (nextCrop && (nextCrop === "All" || CROPS.includes(nextCrop))) setCrop(nextCrop);
    if (nextStress && ["drought", "flood", "salinity", "heat"].includes(nextStress)) setStress(nextStress);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchParams.toString()]);

  const region = REGIONS.find((r) => r.id === regionId) || REGIONS[0];

  const [whatIf, setWhatIf] = useState({
    tempDelta: 0,
    rainPct: 0,
    salinity: salinityToValue(region.soil_salinity),
    active: false,
  });

  // Reset sliders when the region changes so the baseline matches the region.
  useEffect(() => {
    setWhatIf({
      tempDelta: 0,
      rainPct: 0,
      salinity: salinityToValue(region.soil_salinity),
      active: false,
    });
  }, [regionId, region.soil_salinity]);

  // Brief skeleton on each recalculation, so fast updates remain legible.
  useEffect(() => {
    setReady(false);
    const timer = setTimeout(() => setReady(true), 180);
    return () => clearTimeout(timer);
  }, [regionId, stress, crop, whatIf]);

  const adjusted = useMemo(() => applyWhatIf(region, whatIf), [region, whatIf]);
  const results = useMemo(
    () => rankVarieties(VARIETIES, region, stress, crop, whatIf),
    [region, stress, crop, whatIf],
  );

  const top = results.slice(0, 8);
  const StressIcon = STRESS_ICONS[stress] || Sun;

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
    <div className="match-page">
      <div className="page-header">
        <div>
          <p className="eyebrow">Climate Map · merged match flow</p>
          <h1>Pick a place. Pick a stress. See the seeds.</h1>
          <p>
            Click any region on the map, choose the climate stress and crop, then read the ranked
            traditional varieties. Each result shows its score breakdown, evidence strength and what
            is missing.
          </p>
        </div>
        <div className="page-header-side">
          <span className="badge badge-estimate">All climate values: Estimate</span>
        </div>
      </div>

      <div className="match-controls card">
        <div className="control-block">
          <span className="control-label"><StressIcon size={14} /> Climate stress</span>
          <div className="chip-row">
            {STRESS_TYPES.filter((s) => ["drought", "flood", "salinity", "heat"].includes(s)).map((s) => (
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
        <label className="field crop-field">
          Crop
          <select value={crop} onChange={(event) => setCrop(event.target.value)}>
            <option value="All">All crops</option>
            {CROPS.map((c) => <option key={c} value={c}>{c}</option>)}
          </select>
        </label>
        <label className="field region-field">
          Region
          <select value={regionId} onChange={(event) => setRegionId(event.target.value)}>
            {REGIONS.map((r) => (
              <option key={r.id} value={r.id}>{r.district}, {r.state}</option>
            ))}
          </select>
        </label>
      </div>

      <div className="map-layout">
        <section className="map-panel card">
          <div className="map-panel-head">
            <div>
              <strong>India · climate stress regions</strong>
              <span className="small muted">Tap a circle to select. Circle size and colour show estimated risk for {TRAIT_LABELS[stress].toLowerCase()}.</span>
            </div>
            <span className="badge badge-neutral">{REGIONS.length} regions</span>
          </div>
          <div className="map-frame">
            <MapContainer center={[22.4, 79.2]} zoom={4.4} minZoom={4} maxZoom={9} scrollWheelZoom className="india-map">
              <TileLayer
                attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
                url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
              />
              <MapFocus region={region} />
              {REGIONS.map((r) => {
                const risk = riskFor(r, stress);
                const selected = r.id === regionId;
                return (
                  <CircleMarker
                    key={r.id}
                    center={[r.lat, r.lng]}
                    radius={selected ? 13 : risk === "High" ? 9 : risk === "Medium" ? 7.5 : 6}
                    pathOptions={{
                      color: selected ? "#0d3a25" : RISK_COLORS[risk],
                      fillColor: RISK_COLORS[risk],
                      fillOpacity: selected ? 0.95 : 0.7,
                      weight: selected ? 3 : 1.5,
                    }}
                    eventHandlers={{ click: () => setRegionId(r.id) }}
                  >
                    <Popup>
                      <strong>{r.district}, {r.state}</strong><br />
                      {TRAIT_LABELS[stress]} risk: {risk} (estimate)<br />
                      <span style={{ color: "#5c6d60" }}>Tap to select this region</span>
                    </Popup>
                  </CircleMarker>
                );
              })}
            </MapContainer>
            <div className="map-legend" aria-label="Risk legend">
              {Object.entries(RISK_COLORS).map(([label, color]) => (
                <span key={label}><i style={{ background: color }} /> {label} risk</span>
              ))}
              <span className="map-legend-note">Estimate</span>
            </div>
          </div>
        </section>

        <aside className="region-panel card">
          <p className="eyebrow">Selected region</p>
          <h2>{region.district}, {region.state}</h2>
          <p className="small muted">{region.agro_climatic_zone}</p>

          <div className="region-stats">
            <div><span>Rainfall</span><strong>{adjusted.rainfall_mm} mm</strong></div>
            <div><span>Temperature</span><strong>{adjusted.temp_min_c}–{adjusted.temp_max_c} °C</strong></div>
            <div><span>Soil</span><strong>{region.soil_type}</strong></div>
            <div><span>Soil salinity</span><strong>{adjusted.soil_salinity}</strong></div>
            <div><span>Flood risk</span><strong>{region.flood_risk}</strong></div>
            <div><span>Drought risk</span><strong>{region.drought_risk}</strong></div>
          </div>

          <div className="estimate-note">
            <Info size={13} />
            <span>Rounded regional values, not station records. <strong>Estimate</strong> — replace with IMD/NBSS&amp;LUP data.</span>
          </div>

          <div className="divider" />

          <div className="slider-head">
            <span className="control-label"><SlidersHorizontal size={14} /> What if the climate changes?</span>
            <button type="button" className="btn btn-sm" onClick={resetSliders}>
              <RotateCcw size={12} /> Reset
            </button>
          </div>

          <label className="slider">
            <span>Temperature <b>{whatIf.tempDelta > 0 ? "+" : ""}{whatIf.tempDelta} °C</b></span>
            <input type="range" min="-2" max="4" step="1" value={whatIf.tempDelta} onChange={(e) => updateSlider("tempDelta", e.target.value)} aria-label="Temperature change in degrees Celsius" />
          </label>
          <label className="slider">
            <span>Rainfall <b>{whatIf.rainPct > 0 ? "+" : ""}{whatIf.rainPct}%</b></span>
            <input type="range" min="-40" max="40" step="10" value={whatIf.rainPct} onChange={(e) => updateSlider("rainPct", e.target.value)} aria-label="Rainfall change in percent" />
          </label>
          <label className="slider">
            <span>Soil salinity <b>{adjusted.soil_salinity}</b></span>
            <input type="range" min="0" max="100" step="5" value={whatIf.salinity} onChange={(e) => updateSlider("salinity", e.target.value)} aria-label="Expected soil salinity from low to high" />
          </label>
          {whatIf.active && <span className="badge badge-estimate">Adjusted values · Estimate</span>}
        </aside>
      </div>

      <section className="results-section">
        <div className="results-head">
          <div>
            <p className="eyebrow">Ranked matches</p>
            <h2>
              {crop === "All" ? "All crops" : crop} for {TRAIT_LABELS[stress].toLowerCase()} in {region.district}
            </h2>
            <p className="small muted">
              {results.length} variety record{results.length === 1 ? "" : "s"} scored. Sorted by the weighted match score; ties keep dataset order.
            </p>
          </div>
          <div className="results-actions">
            <button
              type="button"
              className="btn btn-sm"
              onClick={() => exportRecommendationCsv({ results, region: adjusted, stress, crop, estimate: true })}
              disabled={!results.length}
            >
              <Download size={13} /> Export CSV report
            </button>
          </div>
        </div>

        {!ready ? (
          <div className="skeleton-list" aria-label="Recalculating matches">
            {[0, 1, 2].map((i) => (
              <div className="card" key={i}>
                <div className="skeleton" style={{ height: 22, width: "36%" }} />
                <div className="skeleton" style={{ height: 12, marginTop: 10, width: "70%" }} />
                <div className="skeleton" style={{ height: 12, marginTop: 6, width: "55%" }} />
                <div className="skeleton" style={{ height: 60, marginTop: 12 }} />
              </div>
            ))}
          </div>
        ) : top.length ? (
          <div className="skeleton-list">
            {top.map((result, index) => (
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
            <Search size={26} />
            <strong>No varieties for this crop and region</strong>
            <p>Try “All crops”, a different stress, or add a record through the contribution form.</p>
          </div>
        )}

        <p className="method-note">
          <Info size={14} /> Score = stress trait (40) + origin climate similarity (25) + soil match (15) +
          evidence strength (20). A high score is a research lead, not a guarantee. Missing traits are scored
          as zero evidence, never as tolerance.
        </p>
      </section>
    </div>
  );
}
