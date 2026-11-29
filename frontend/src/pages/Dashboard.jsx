import { useState } from "react";
import { Link } from "react-router-dom";
import {
  ArrowRight,
  ArrowUpRight,
  BookOpenCheck,
  Combine,
  Database,
  FileWarning,
  FlaskConical,
  Map,
  Sparkles,
  Sprout,
  TriangleAlert,
} from "lucide-react";
import { REGIONS, VARIETIES } from "../data/index.js";
import { datasetSummary, gapLeaderboard, hasNoStressRating } from "../services/scoring.js";
import { useApp } from "../context/AppContext.jsx";
import "./Dashboard.css";

const LEADERBOARD_TABS = [
  ["crops", "Crops"],
  ["traits", "Traits"],
  ["states", "States"],
];

export default function Dashboard() {
  const { isFarmer } = useApp();
  const [board, setBoard] = useState("crops");
  const summary = datasetSummary(VARIETIES);
  const gaps = gapLeaderboard(VARIETIES);

  const total = VARIETIES.length;
  const rated = VARIETIES.filter((variety) => !hasNoStressRating(variety)).length;
  const fieldTrial = VARIETIES.filter((variety) =>
    (variety.evidence || []).some((evidence) => evidence.strength === "Field-trial verified"),
  ).length;
  const sourcedRegions = REGIONS.filter((region) => region.source_type !== "Estimate").length;

  const completeness = [
    {
      label: "Varieties with a usable stress rating",
      value: rated,
      max: total,
      note: `${total - rated} records are flagged as having no usable stress rating.`,
    },
    {
      label: "Varieties with a documented source",
      value: summary.verified,
      max: total,
      note: "Documented means at least one institute, government or peer-reviewed record is attached.",
    },
    {
      label: "Varieties with field-trial verification",
      value: fieldTrial,
      max: total,
      note: "No record is field-trial verified yet. This is the biggest research gap.",
    },
    {
      label: "Regions with sourced climate data",
      value: sourcedRegions,
      max: REGIONS.length,
      note: "All 34 district profiles are estimates until IMD/NBSS&LUP values are attached.",
    },
  ];

  const leaderboard = gaps[board].slice(0, 7);

  return (
    <div className="dashboard-page">
      <header className="dashboard-hero">
        <div className="dashboard-hero-copy">
          <p className="eyebrow">Hackathon Problem Statement 1803 · Agro Tech</p>
          <h1>India's seed diversity is mapped. Its evidence is not.</h1>
          <p>
            Over 100,000 landraces sit in the National Gene Bank and 5,346 farmers' varieties are
            registered. Their drought, flood and salinity tolerance is mostly not searchable — so a
            few hybrids take over while resilient traditional seeds go unused.
          </p>
          <div className="dashboard-hero-actions">
            <Link to="/combiner" className="btn btn-primary btn-lg">
              <Combine size={17} /> Start combining seeds <ArrowRight size={15} />
            </Link>
            <Link to="/combiner?demo=1" className="btn btn-gold btn-lg">
              <Sparkles size={16} /> Try the 60-second demo
            </Link>
          </div>
        </div>
        <div className="problem-strip" aria-label="Problem scale">
          <div className="problem-stat">
            <BookOpenCheck size={17} />
            <strong>100,000+</strong>
            <span>landraces and traditional varieties conserved</span>
          </div>
          <div className="problem-stat">
            <FileWarning size={17} />
            <strong>5,346</strong>
            <span>farmers' varieties registered with PPV&amp;FRA</span>
          </div>
          <div className="problem-stat">
            <FlaskConical size={17} />
            <strong>~300</strong>
            <span>superior traditional varieties identified for scale-up</span>
          </div>
          <div className="problem-stat problem-stat-warn">
            <TriangleAlert size={17} />
            <strong>{total - rated}</strong>
            <span>records in this register still have no usable stress rating</span>
          </div>
        </div>
      </header>

      <section className="dashboard-completeness card" aria-label="Data completeness">
        <div className="chart-head">
          <div>
            <p className="eyebrow">Data completeness</p>
            <h2>What this register can and cannot prove</h2>
            <p className="card-note">
              Completeness is measured against the {total} variety records and {REGIONS.length} region
              profiles shipped with the prototype. No badge is decorative: it reflects a record.
            </p>
          </div>
          <span className="badge badge-estimate">Prototype</span>
        </div>
        <div className="completeness-grid">
          {completeness.map((item) => {
            const pct = item.max ? Math.round((item.value / item.max) * 100) : 0;
            return (
              <div className="completeness-item" key={item.label}>
                <div className="completeness-top">
                  <span>{item.label}</span>
                  <strong>{pct}%</strong>
                </div>
                <div className="completeness-track" role="img" aria-label={`${item.label}: ${pct}%`}>
                  <span style={{ width: `${pct}%` }} className={pct < 40 ? "low" : pct < 80 ? "mid" : ""} />
                </div>
                <p className="small muted">{item.value} of {item.max} · {item.note}</p>
              </div>
            );
          })}
        </div>
      </section>

      <div className="dashboard-lower">
        <section className="card leaderboard-card research-only" aria-label="Data gap leaderboard">
          <div className="chart-head">
            <div>
              <p className="eyebrow">Data gap leaderboard</p>
              <h2>Where research is weakest</h2>
              <p className="card-note">
                Ranked by evidence score: 60% documented-source share, 40% usable stress ratings.
                Lower means planners should prioritise evaluation here.
              </p>
            </div>
          </div>
          <div className="lb-tabs" role="tablist" aria-label="Leaderboard grouping">
            {LEADERBOARD_TABS.map(([key, label]) => (
              <button
                key={key}
                type="button"
                role="tab"
                aria-selected={board === key}
                className={board === key ? "on" : ""}
                onClick={() => setBoard(key)}
              >
                {label}
              </button>
            ))}
          </div>
          <div className="lb-list">
            {leaderboard.map((row, index) => (
              <div className="lb-row" key={row.name}>
                <span className="lb-rank">{index + 1}</span>
                <div className="lb-main">
                  <div className="lb-name">
                    <strong>{row.name}</strong>
                    <span>{row.total} record{row.total === 1 ? "" : "s"}</span>
                  </div>
                  <div className="lb-track" aria-hidden="true">
                    <span style={{ width: `${Math.max(row.evidenceScore, 4)}%` }} />
                  </div>
                </div>
                <div className="lb-metrics">
                  <span title="Share with a documented source">{row.documentedPct}% sourced</span>
                  <span title="Share with a usable stress rating">{row.ratedPct}% rated</span>
                  <strong>{row.evidenceScore}</strong>
                </div>
              </div>
            ))}
          </div>
          <p className="small muted">
            Every crop group, stress trait and state in the register has at least one evidence gap.
            The lowest row is the strongest case for a new evaluation trial.
          </p>
        </section>

        <aside className="stack">
          <section className="card dashboard-how">
            <p className="eyebrow">How the Seed Combiner works</p>
            <h2>Three honest steps</h2>
            <ol className="dashboard-steps">
              <li><span>1</span><div><strong>Set the place and the goal</strong><small>Crop, region, stress and the traits you want in the offspring or companion crop.</small></div></li>
              <li><span>2</span><div><strong>Rank pairs, not just seeds</strong><small>Wanted traits 35 · complementarity 20 · climate 25 · soil 10 · evidence 10.</small></div></li>
              <li><span>3</span><div><strong>Read evidence and gaps together</strong><small>Each result shows sources, confidence, risks and a concrete next step.</small></div></li>
            </ol>
            <Link className="btn btn-sm btn-primary" to="/combiner">
              Open Seed Combiner <ArrowUpRight size={13} />
            </Link>
          </section>

          <section className="card dashboard-quick">
            <p className="eyebrow">Other ways in</p>
            <Link to="/climate-match"><Map size={18} /><div><strong>Climate Map</strong><span>Click a district for a ranked shortlist</span></div><ArrowUpRight size={14} /></Link>
            <Link to="/explorer"><Sprout size={18} /><div><strong>Variety Explorer</strong><span>Search 30 records and their sources</span></div><ArrowUpRight size={14} /></Link>
            <Link to="/assistant"><Database size={18} /><div><strong>Seed Advisor</strong><span>Ask questions grounded in the data</span></div><ArrowUpRight size={14} /></Link>
          </section>
        </aside>
      </div>

      <p className="data-disclaimer">
        Scale figures are from the hackathon problem statement and public PPV&amp;FRA/NBPGR framing.
        Register-level counts are live from this prototype dataset. Climate values are estimates;
        trait records are placeholders or documented claims, not field-trial findings.
        {isFarmer ? " Ask your local extension officer before changing what you plant." : " See data/sources.md for where to attach real records."}
      </p>
    </div>
  );
}
