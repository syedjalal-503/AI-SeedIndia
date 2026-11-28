import { Link } from "react-router-dom";
import {
  Sprout,
  MapPin,
  Layers,
  ShieldAlert,
  ArrowUpRight,
  Map,
  Target,
  GitMerge,
  BrainCircuit,
} from "lucide-react";
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  PieChart,
  Pie,
  Cell,
  Legend,
} from "recharts";
import { CROPS, REGIONS, STRESS_TYPES, TRAIT_LABELS, VARIETIES } from "../data/index.js";
import { datasetSummary } from "../services/scoring.js";
import { useApp } from "../context/AppContext.jsx";
import PrototypeBanner from "../components/ui/PrototypeBanner.jsx";
import EvidenceBadge from "../components/ui/EvidenceBadge.jsx";
import "./Dashboard.css";

const COLORS = ["#175c3a", "#c99a3b", "#8c9a7c", "#b4614c", "#5c7f8c"];

export default function Dashboard() {
  const { isFarmer } = useApp();
  const summary = datasetSummary(VARIETIES);

  const traitData = STRESS_TYPES.map((type) => ({
    trait: TRAIT_LABELS[type].replace(" / submergence", ""),
    count: summary.traitCounts[type] || 0,
  })).filter((row) => row.count > 0);

  const stateData = Object.entries(summary.stateCounts)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 9)
    .map(([state, count]) => ({ state, count }));

  const verifiedData = [
    { name: "Has a documented source", value: summary.verified },
    { name: "Placeholder / unverified only", value: summary.unverified },
  ];

  const total = VARIETIES.length;

  return (
    <div className="dashboard-page">
      <div className="page-header">
        <div>
          <p className="eyebrow">Mapping India's traditional seed diversity</p>
          <h1>AI-SeedIndia Dashboard</h1>
          <p>
            {isFarmer
              ? "See which traditional seeds are recorded for drought, flood and salty soil, and how strong the proof is."
              : "Organise landraces and farmers' varieties by stress tolerance, map them against regional conditions, and keep every recommendation tied to its evidence and gaps."}
          </p>
        </div>
        <div className="page-header-side">
          <EvidenceBadge level="Low" />
          <span className="badge badge-estimate">Prototype · demo data</span>
        </div>
      </div>

      <PrototypeBanner compact={isFarmer} />

      <section className="grid-4 dashboard-stats" aria-label="Dataset summary">
        <div className="stat-tile">
          <span className="stat-icon"><Sprout size={18} /></span>
          <strong>{total}</strong>
          <span>Traditional varieties</span>
          <small>Placeholder-labelled records</small>
        </div>
        <div className="stat-tile">
          <span className="stat-icon"><MapPin size={18} /></span>
          <strong>{REGIONS.length}</strong>
          <span>Climate regions</span>
          <small>All climate values are estimates</small>
        </div>
        <div className="stat-tile">
          <span className="stat-icon"><Layers size={18} /></span>
          <strong>{CROPS.length}</strong>
          <span>Crop groups</span>
          <small>{CROPS.slice(0, 3).join(", ")} and more</small>
        </div>
        <div className="stat-tile stat-warn">
          <span className="stat-icon"><ShieldAlert size={18} /></span>
          <strong>{summary.withUnknownStress}</strong>
          <span>No usable stress rating</span>
          <small>Every stress trait is Unknown or absent</small>
        </div>
      </section>

      <section className="dashboard-grid">
        <div className="card chart-card">
          <div className="chart-head">
            <div>
              <p className="eyebrow">Live from the dataset</p>
              <h2>Varieties by stress trait</h2>
              <p className="card-note">A variety can appear under more than one stress. Unknown ratings are not counted.</p>
            </div>
          </div>
          <div className="chart-body">
            <ResponsiveContainer width="100%" height={250}>
              <BarChart data={traitData} margin={{ top: 8, right: 8, left: -18, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e3dfd0" />
                <XAxis dataKey="trait" tick={{ fontSize: 11, fill: "#5c6d60" }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: "#5c6d60" }} />
                <Tooltip contentStyle={{ fontSize: 12, borderRadius: 8, borderColor: "#dcd8c6" }} />
                <Bar dataKey="count" name="Varieties" fill="#175c3a" radius={[5, 5, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="card chart-card">
          <div className="chart-head">
            <div>
              <p className="eyebrow">Evidence check</p>
              <h2>Documented vs unverified</h2>
              <p className="card-note">"Documented" means at least one institute, government or peer-reviewed record is attached. None have field-trial verification yet.</p>
            </div>
          </div>
          <div className="chart-body">
            <ResponsiveContainer width="100%" height={250}>
              <PieChart>
                <Pie data={verifiedData} dataKey="value" nameKey="name" innerRadius={55} outerRadius={85} paddingAngle={3}>
                  {verifiedData.map((entry, index) => (
                    <Cell key={entry.name} fill={index === 0 ? "#175c3a" : "#c99a3b"} />
                  ))}
                </Pie>
                <Tooltip contentStyle={{ fontSize: 12 }} />
                <Legend wrapperStyle={{ fontSize: 11 }} />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="card chart-card">
          <div className="chart-head">
            <div>
              <p className="eyebrow">Geographic spread</p>
              <h2>Varieties by state</h2>
              <p className="card-note">Top nine states by number of records that list the state as an origin.</p>
            </div>
          </div>
          <div className="chart-body">
            <ResponsiveContainer width="100%" height={270}>
              <BarChart data={stateData} layout="vertical" margin={{ top: 4, right: 14, left: 34, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e3dfd0" />
                <XAxis type="number" allowDecimals={false} tick={{ fontSize: 11, fill: "#5c6d60" }} />
                <YAxis type="category" dataKey="state" width={95} tick={{ fontSize: 11, fill: "#5c6d60" }} />
                <Tooltip contentStyle={{ fontSize: 12, borderRadius: 8, borderColor: "#dcd8c6" }} />
                <Bar dataKey="count" name="Varieties" fill="#c99a3b" radius={[0, 5, 5, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="card how-card">
          <p className="eyebrow">How a match is built</p>
          <h2>Four honest components</h2>
          <ol className="how-list">
            <li><strong>Stress trait</strong> — the recorded level for drought, flood or salinity (40 points).</li>
            <li><strong>Origin climate</strong> — how similar the variety's home region is to your region (25).</li>
            <li><strong>Soil</strong> — soil family similarity (15).</li>
            <li><strong>Evidence</strong> — source quality behind the trait claim (20).</li>
          </ol>
          <p className="card-note">
            A high score does not prove a variety will grow. Unknown is treated as no evidence, never as zero tolerance.
          </p>
          <Link className="btn btn-primary btn-sm" to="/climate-match">
            Try the climate match <ArrowUpRight size={14} />
          </Link>
        </div>
      </section>

      <section className="card quick-section">
        <div className="chart-head">
          <div>
            <p className="eyebrow">Get started</p>
            <h2>Choose a question</h2>
          </div>
        </div>
        <div className="quick-grid">
          <Link to="/climate-match" className="quick-tile">
            <Map size={21} />
            <div><strong>Which seeds suit my district?</strong><span>Click a region on the map</span></div>
            <ArrowUpRight size={15} />
          </Link>
          <Link to="/explorer" className="quick-tile">
            <Sprout size={21} />
            <div><strong>What is recorded for a variety?</strong><span>Search and filter 30 records</span></div>
            <ArrowUpRight size={15} />
          </Link>
          <Link to="/recommendations" className="quick-tile">
            <Target size={21} />
            <div><strong>What if rainfall drops?</strong><span>Adjust the climate sliders</span></div>
            <ArrowUpRight size={15} />
          </Link>
          <Link to="/breeding" className="quick-tile">
            <GitMerge size={21} />
            <div><strong>Which parents combine tolerances?</strong><span>Open the 8×8 stress matrix</span></div>
            <ArrowUpRight size={15} />
          </Link>
          <Link to="/assistant" className="quick-tile">
            <BrainCircuit size={21} />
            <div><strong>Ask about a region or variety</strong><span>Answers from the dataset only</span></div>
            <ArrowUpRight size={15} />
          </Link>
        </div>
      </section>

      <p className="data-disclaimer">
        Dataset: {total} records, {summary.verified} with at least one documented source,{" "}
        {summary.unverified} placeholder-only. Climate profiles are rounded regional estimates. See{" "}
        <strong>data/sources.md</strong> in the repository for the real sources to attach.
      </p>
    </div>
  );
}
