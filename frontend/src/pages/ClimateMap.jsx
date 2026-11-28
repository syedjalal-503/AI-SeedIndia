import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import {
  CircleMarker,
  MapContainer,
  Popup,
  TileLayer,
  useMap,
} from "react-leaflet";
import {
  ArrowUpRight,
  CloudRain,
  Droplets,
  Info,
  Layers,
  MapPin,
  Sprout,
  ThermometerSun,
  Wind,
} from "lucide-react";
import "leaflet/dist/leaflet.css";

import PageHeader from "../components/ui/PageHeader";
import Panel from "../components/ui/Panel";
import Badge from "../components/ui/Badge";
import Note from "../components/ui/Note";
import { ErrorState, LoadingRows } from "../components/ui/PageState";
import useApi from "../hooks/useApi";
import { api } from "../api/client";
import "./ClimateMap.css";

const STRESS_COLORS = {
  Drought: "#cd8a2c",
  Flood: "#3b83b9",
  Salinity: "#8f6bb5",
  Heat: "#cf5e46",
};

const STRESS_ICONS = {
  Drought: Wind,
  Flood: Droplets,
  Salinity: CloudRain,
  Heat: ThermometerSun,
};

const FILTERS = ["All", "Drought", "Flood", "Salinity", "Heat"];

function MarkerColor(region) {
  return STRESS_COLORS[region.primary_stress] || "#2f7d51";
}

function MapFocus({ position }) {
  const map = useMap();
  useEffect(() => {
    if (position) map.flyTo(position, 5.5, { duration: 0.8 });
  }, [map, position]);
  return null;
}

export default function ClimateMap() {
  const [activeStress, setActiveStress] = useState("All");
  const [selectedId, setSelectedId] = useState(null);

  const regions = useApi((signal) => api.regions({}, signal), []);
  const allRegions = useMemo(() => regions.data || [], [regions.data]);

  const filtered = useMemo(
    () =>
      activeStress === "All"
        ? allRegions
        : allRegions.filter(
            (region) =>
              region.primary_stress === activeStress ||
              region.secondary_stress === activeStress
          ),
    [allRegions, activeStress]
  );

  const selected =
    filtered.find((region) => region.id === selectedId) ||
    allRegions.find((region) => region.id === selectedId) ||
    filtered[0] ||
    null;

  const recommendations = useApi(
    (signal) =>
      selected ? api.regionSeeds(selected.id, { limit: 3 }, signal) : Promise.resolve([]),
    [selected?.id]
  );

  const position = selected ? [selected.latitude, selected.longitude] : null;
  const StressIcon = selected ? STRESS_ICONS[selected.primary_stress] : MapPin;

  return (
    <div className="page climate-page">
      <PageHeader
        eyebrow="Geospatial climate intelligence"
        title="Climate stress map"
        description="District profiles built from IMD climate normals and NBSS soil surveys. Pick a stress layer to see which regions carry that pressure, then read the varieties that fit."
        actions={
          <Badge tone="brand" dot>
            {allRegions.length} district profiles
          </Badge>
        }
      />

      <Panel className="map-filter-panel">
        <span className="filter-label">
          <Layers size={14} /> Stress layer
        </span>
        <div className="chip-row">
          {FILTERS.map((stress) => (
            <button
              type="button"
              key={stress}
              className={`chip ${activeStress === stress ? "is-active" : ""}`}
              onClick={() => {
                setActiveStress(stress);
                setSelectedId(null);
              }}
            >
              {stress === "All" ? "All regions" : stress}
              {stress !== "All" && (
                <span
                  className="chip-dot"
                  style={{ color: STRESS_COLORS[stress] }}
                />
              )}
            </button>
          ))}
        </div>
        <span className="map-count">{filtered.length} shown</span>
      </Panel>

      {regions.loading && (
        <div className="stack">
          <div className="skeleton" style={{ height: 460 }} />
        </div>
      )}
      {regions.error && <ErrorState message={regions.error} onRetry={regions.reload} />}

      {regions.data && (
        <div className="map-layout">
          <Panel className="map-panel">
            <div className="map-frame">
              <MapContainer
                center={[22.5, 80]}
                zoom={4.4}
                minZoom={4}
                maxZoom={10}
                scrollWheelZoom
                className="india-map"
              >
                <TileLayer
                  attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
                  url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
                />

                <MapFocus position={position} />

                {filtered.map((region) => {
                  const isActive = selected?.id === region.id;
                  return (
                    <CircleMarker
                      key={region.id}
                      center={[region.latitude, region.longitude]}
                      radius={isActive ? 13 : 8}
                      pathOptions={{
                        color: MarkerColor(region),
                        fillColor: MarkerColor(region),
                        fillOpacity: isActive ? 0.92 : 0.62,
                        weight: isActive ? 4 : 2,
                        opacity: 0.9,
                      }}
                      eventHandlers={{
                        click: () => setSelectedId(region.id),
                      }}
                    >
                      <Popup>
                        <strong>{region.district}</strong>
                        <br />
                        {region.state} · {region.primary_stress}
                        <br />
                        {region.annual_rainfall_mm} mm · {region.soil_type}
                      </Popup>
                    </CircleMarker>
                  );
                })}
              </MapContainer>

              <div className="map-legend">
                {Object.entries(STRESS_COLORS).map(([stress, color]) => (
                  <span key={stress}>
                    <i style={{ background: color }} />
                    {stress}
                  </span>
                ))}
              </div>
            </div>
          </Panel>

          <aside className="map-detail">
            {selected ? (
              <>
                <Panel className="region-card">
                  <div className="region-card__head">
                    <span
                      className="region-card__icon"
                      style={{ color: MarkerColor(selected) }}
                    >
                      <StressIcon size={20} />
                    </span>
                    <div>
                      <p className="eyebrow">Selected district</p>
                      <h2>{selected.district}</h2>
                      <p className="region-card__state">
                        {selected.state} · {selected.agro_climatic_zone}
                      </p>
                    </div>
                  </div>

                  <div className="region-badges">
                    <Badge stress={selected.primary_stress}>
                      Primary: {selected.primary_stress}
                    </Badge>
                    {selected.secondary_stress &&
                      selected.secondary_stress !== selected.primary_stress && (
                        <Badge stress={selected.secondary_stress}>
                          Secondary: {selected.secondary_stress}
                        </Badge>
                      )}
                  </div>

                  <div className="region-stats">
                    <div>
                      <span>Annual rainfall</span>
                      <strong>{selected.annual_rainfall_mm} mm</strong>
                    </div>
                    <div>
                      <span>Rainfall variability</span>
                      <strong>{selected.rainfall_variability_pct}%</strong>
                    </div>
                    <div>
                      <span>Avg. temperature</span>
                      <strong>{selected.avg_temp_c} °C</strong>
                    </div>
                    <div>
                      <span>Drought months</span>
                      <strong>{selected.drought_months}</strong>
                    </div>
                  </div>

                  <div className="region-soil">
                    <strong>{selected.soil_type}</strong>
                    <p>
                      {selected.texture} · pH {selected.ph_min}–{selected.ph_max} ·{" "}
                      {selected.water_holding_capacity} water holding ·{" "}
                      {selected.drainage} drainage
                    </p>
                  </div>

                  <Link
                    className="btn btn-ghost region-card__cta"
                    to={`/recommendations?state=${encodeURIComponent(
                      selected.state
                    )}&district=${encodeURIComponent(selected.district)}`}
                  >
                    Score varieties for this district <ArrowUpRight size={15} />
                  </Link>
                </Panel>

                <Panel
                  title="Best documented fits"
                  description={`Ranked for ${selected.primary_stress?.toLowerCase()} stress in ${selected.soil_type?.toLowerCase()}.`}
                  icon={Sprout}
                >
                  {recommendations.loading && <LoadingRows rows={3} height={52} />}
                  {recommendations.error && (
                    <ErrorState
                      message={recommendations.error}
                      onRetry={recommendations.reload}
                    />
                  )}
                  {recommendations.data?.length === 0 && (
                    <p className="tiny">
                      No variety is documented for this district yet.
                    </p>
                  )}
                  {recommendations.data?.map((item) => (
                    <div className="data-row" key={item.seed.id}>
                      <div className="data-row__body">
                        <strong>{item.seed.name}</strong>
                        <span>
                          {item.seed.crop} · {item.band} · evidence{" "}
                          {item.evidence.confidence}/100
                        </span>
                      </div>
                      <span className="data-row__value">{Math.round(item.score)}</span>
                    </div>
                  ))}
                </Panel>
              </>
            ) : (
              <Panel>
                <p className="tiny">Select a district marker to inspect its profile.</p>
              </Panel>
            )}
          </aside>
        </div>
      )}

      <Note title="About these layers" icon={Info}>
        Climate values are 1991–2020 district normals and soil attributes come from
        regional survey summaries. A layer describing drought or salinity pressure is
        not a live alert or an official risk classification; always check the current
        season with the local agriculture department.
      </Note>
    </div>
  );
}
