import { useMemo, useState } from "react";
import {
  MapContainer,
  TileLayer,
  CircleMarker,
  Popup,
  useMap,
} from "react-leaflet";

import {
  MapPin,
  Layers,
  CloudSun,
  Droplets,
  ThermometerSun,
  Wind,
  Info,
} from "lucide-react";

import "leaflet/dist/leaflet.css";
import "./ClimateMap.css";

const regionData = [
  {
    id: 1,
    state: "Telangana",
    city: "Hyderabad",
    position: [17.385, 78.4867],
    stress: "Drought",
    description: "Illustrative drought-monitoring location.",
    crops: ["Rice", "Millet", "Pulses"],
  },
  {
    id: 2,
    state: "Rajasthan",
    city: "Jaipur",
    position: [26.9124, 75.7873],
    stress: "Heat",
    description: "Illustrative heat-monitoring location.",
    crops: ["Millet", "Pulses"],
  },
  {
    id: 3,
    state: "Odisha",
    city: "Bhubaneswar",
    position: [20.2961, 85.8245],
    stress: "Flood",
    description: "Illustrative flood-monitoring location.",
    crops: ["Rice", "Pulses"],
  },
  {
    id: 4,
    state: "Kerala",
    city: "Kochi",
    position: [9.9312, 76.2673],
    stress: "Flood",
    description: "Illustrative flood-monitoring location.",
    crops: ["Rice"],
  },
  {
    id: 5,
    state: "Tamil Nadu",
    city: "Chennai",
    position: [13.0827, 80.2707],
    stress: "Heat",
    description: "Illustrative heat-monitoring location.",
    crops: ["Rice", "Millet"],
  },
  {
    id: 6,
    state: "Maharashtra",
    city: "Nagpur",
    position: [21.1458, 79.0882],
    stress: "Drought",
    description: "Illustrative drought-monitoring location.",
    crops: ["Millet", "Pulses"],
  },
];

const stressStyles = {
  Drought: {
    color: "#d99a35",
    icon: Wind,
    description: "Drought monitoring",
  },
  Heat: {
    color: "#dc6b51",
    icon: ThermometerSun,
    description: "Heat monitoring",
  },
  Flood: {
    color: "#448dc2",
    icon: Droplets,
    description: "Flood monitoring",
  },
};

function getMarkerColor(stress) {
  return stressStyles[stress]?.color || "#54875b";
}

function MapResizeHandler() {
  useMap();

  // Leaflet automatically manages its map container.
  // This component is reserved for future responsive map controls.
  return null;
}

export default function ClimateMap() {
  const [activeStress, setActiveStress] = useState("All");
  const [selectedRegion, setSelectedRegion] = useState(regionData[0]);

  const filteredRegions = useMemo(() => {
    if (activeStress === "All") return regionData;

    return regionData.filter((region) => region.stress === activeStress);
  }, [activeStress]);

  const handleStressChange = (stress) => {
    setActiveStress(stress);

    const matchingRegion =
      stress === "All"
        ? regionData[0]
        : regionData.find((region) => region.stress === stress);

    if (matchingRegion) {
      setSelectedRegion(matchingRegion);
    }
  };

  return (
    <div className="climate-map-page">
      <div className="climate-map-heading">
        <div>
          <p className="eyebrow">GEOSPATIAL CLIMATE INTELLIGENCE</p>
          <h1>
            Climate Stress Map <MapPin size={27} />
          </h1>
          <p>
            Explore illustrative regional climate-monitoring locations across
            India.
          </p>
        </div>

        <span className="map-demo-badge">
          <span /> Prototype map
        </span>
      </div>

      <div className="map-warning">
        <Info size={19} />
        <div>
          <strong>Illustrative data only</strong>
          <p>
            Marker positions identify representative cities. Stress categories
            are synthetic examples, not current climate observations, forecasts
            or official risk classifications.
          </p>
        </div>
      </div>

      <div className="map-filter-panel">
        <div className="map-filter-heading">
          <Layers size={19} />
          <strong>Climate stress layers</strong>
        </div>

        <div className="stress-filter-buttons">
          <button
            className={activeStress === "All" ? "selected" : ""}
            onClick={() => handleStressChange("All")}
          >
            All layers
          </button>

          <button
            className={activeStress === "Drought" ? "selected" : ""}
            onClick={() => handleStressChange("Drought")}
          >
            <Wind size={15} /> Drought
          </button>

          <button
            className={activeStress === "Heat" ? "selected" : ""}
            onClick={() => handleStressChange("Heat")}
          >
            <ThermometerSun size={15} /> Heat
          </button>

          <button
            className={activeStress === "Flood" ? "selected" : ""}
            onClick={() => handleStressChange("Flood")}
          >
            <Droplets size={15} /> Flood
          </button>
        </div>
      </div>

      <div className="climate-map-layout">
        <section className="map-container-panel">
          <div className="map-topbar">
            <div>
              <strong>India · Regional overview</strong>
              <span>Representative city locations</span>
            </div>
            <span className="map-location-count">
              {filteredRegions.length} locations
            </span>
          </div>

          <div className="leaflet-map-wrapper">
            <MapContainer
              center={[22.5, 80]}
              zoom={4.6}
              minZoom={4}
              maxZoom={10}
              scrollWheelZoom={true}
              className="india-leaflet-map"
            >
              <TileLayer
                attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
                url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
              />

              <MapResizeHandler />

              {filteredRegions.map((region) => (
                <CircleMarker
                  key={region.id}
                  center={region.position}
                  radius={selectedRegion?.id === region.id ? 12 : 9}
                  pathOptions={{
                    color: getMarkerColor(region.stress),
                    fillColor: getMarkerColor(region.stress),
                    fillOpacity: 0.75,
                    weight: 3,
                  }}
                  eventHandlers={{
                    click: () => setSelectedRegion(region),
                  }}
                >
                  <Popup>
                    <strong>{region.state}</strong>
                    <br />
                    {region.city}
                    <br />
                    {region.stress} · Demo category
                  </Popup>
                </CircleMarker>
              ))}
            </MapContainer>
          </div>

          <div className="map-legend">
            {Object.entries(stressStyles).map(([name, style]) => (
              <div key={name}>
                <span style={{ background: style.color }} />
                {name}
              </div>
            ))}
          </div>
        </section>

        <aside className="region-details-panel">
          <div className="region-details-title">
            <div className="region-details-icon">
              <MapPin size={20} />
            </div>
            <div>
              <p className="eyebrow">REGION DETAILS</p>
              <h2>Selected location</h2>
            </div>
          </div>

          {selectedRegion ? (
            <>
              <h3>{selectedRegion.state}</h3>
              <p className="region-city">{selectedRegion.city}</p>

              <div className="region-stress-card">
                <span>Illustrative stress category</span>
                <strong
                  style={{
                    color: getMarkerColor(selectedRegion.stress),
                  }}
                >
                  {selectedRegion.stress}
                </strong>
                <p>{selectedRegion.description}</p>
              </div>

              <div className="region-crops">
                <strong>Associated crop categories</strong>
                <div>
                  {selectedRegion.crops.map((crop) => (
                    <span key={crop}>{crop}</span>
                  ))}
                </div>
              </div>

              <div className="region-evidence">
                <Info size={16} />
                <p>
                  Climate measurements, soil observations and verified seed
                  records have not yet been connected for this location.
                </p>
              </div>
            </>
          ) : (
            <p>Select a marker on the map to inspect a location.</p>
          )}
        </aside>
      </div>

      <section className="map-bottom-note">
        <CloudSun size={19} />
        <div>
          <strong>Next integration: live climate data</strong>
          <p>
            The next development phase will connect climate observations,
            rainfall records and verified geographic data to replace these
            illustrative categories.
          </p>
        </div>
      </section>
    </div>
  );
}
