import {
  Sprout,
  MapPin,
  CloudSun,
  ShieldCheck,
  ArrowUpRight,
  // Search,
  Map,
  Lightbulb,
} from "lucide-react";

import StatCard from "../components/ui/StatCard";
import "./Dashboard.css";

const seedHighlights = [
  {
    name: "Kalanamak",
    crop: "Rice",
    region: "Uttar Pradesh",
    note: "Traditional aromatic rice variety",
  },
  {
    name: "Navara",
    crop: "Rice",
    region: "Kerala",
    note: "Traditional rice landrace",
  },
  {
    name: "Pokkali",
    crop: "Rice",
    region: "Kerala",
    note: "Traditional coastal rice system",
  },
];

const climateWatch = [
  { region: "Telangana", stress: "Drought monitoring", level: "Watch" },
  { region: "Odisha", stress: "Heavy rainfall monitoring", level: "Watch" },
  {
    region: "Rajasthan",
    stress: "Heat stress monitoring",
    level: "High attention",
  },
];

export default function Dashboard() {
  return (
    <div className="dashboard">
      <div className="dashboard-heading">
        <div>
          <p className="eyebrow">AGRICULTURAL INTELLIGENCE PLATFORM</p>
          <h1>Welcome to AI-SeedIndia 🌱</h1>
          <p className="dashboard-description">
            Explore traditional seed diversity and investigate how it relates to
            climate-stressed regions across India.
          </p>
        </div>

        <div className="prototype-label">Prototype · Demo data</div>
      </div>

      <section className="stats-grid">
        <StatCard
          title="Seed varieties"
          value="—"
          subtitle="Awaiting verified database"
          icon={Sprout}
        />
        <StatCard
          title="Regions mapped"
          value="—"
          subtitle="Geographic data not connected"
          icon={MapPin}
        />
        <StatCard
          title="Climate indicators"
          value="—"
          subtitle="Climate feed not connected"
          icon={CloudSun}
        />
        <StatCard
          title="Verified records"
          value="—"
          subtitle="Evidence review pending"
          icon={ShieldCheck}
        />
      </section>

      <section className="dashboard-grid">
        <div className="dashboard-panel seed-panel">
          <div className="panel-heading">
            <div>
              <p className="eyebrow">SEED BIODIVERSITY</p>
              <h2>Traditional seed highlights</h2>
            </div>
            <Sprout size={21} />
          </div>

          <p className="panel-description">
            Examples to explore. Verify local names, traits and sources before
            using them in recommendations.
          </p>

          <div className="seed-list">
            {seedHighlights.map((seed) => (
              <div className="seed-row" key={seed.name}>
                <div className="seed-symbol">
                  <Sprout size={19} />
                </div>
                <div className="seed-info">
                  <strong>{seed.name}</strong>
                  <span>
                    {seed.crop} · {seed.region}
                  </span>
                  <small>{seed.note}</small>
                </div>
                <ArrowUpRight size={17} />
              </div>
            ))}
          </div>
        </div>

        <div className="dashboard-panel climate-panel">
          <div className="panel-heading">
            <div>
              <p className="eyebrow">REGIONAL INTELLIGENCE</p>
              <h2>Climate watchlist</h2>
            </div>
            <CloudSun size={21} />
          </div>

          <p className="panel-description">
            Illustrative monitoring categories, not live climate alerts.
          </p>

          <div className="climate-list">
            {climateWatch.map((item) => (
              <div className="climate-row" key={item.region}>
                <div>
                  <strong>{item.region}</strong>
                  <span>{item.stress}</span>
                </div>
                <span className="watch-tag">{item.level}</span>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="dashboard-panel quick-panel">
        <div className="panel-heading">
          <div>
            <p className="eyebrow">GET STARTED</p>
            <h2>Explore the platform</h2>
          </div>
        </div>

        <div className="quick-actions">
          <a href="/seed-explorer" className="quick-action">
            <Sprout size={22} />
            <div>
              <strong>Explore seeds</strong>
              <span>Browse traditional varieties</span>
            </div>
            <ArrowUpRight size={17} />
          </a>

          <a href="/climate-map" className="quick-action">
            <Map size={22} />
            <div>
              <strong>View climate map</strong>
              <span>Explore regional climate layers</span>
            </div>
            <ArrowUpRight size={17} />
          </a>

          <a href="/recommendations" className="quick-action">
            <Lightbulb size={22} />
            <div>
              <strong>Get recommendations</strong>
              <span>Investigate seed-region suitability</span>
            </div>
            <ArrowUpRight size={17} />
          </a>
        </div>
      </section>

      <p className="data-disclaimer">
        Data note: This dashboard is a prototype. No live climate feed, verified
        national seed count, or validated suitability score is currently
        connected.
      </p>
    </div>
  );
}
