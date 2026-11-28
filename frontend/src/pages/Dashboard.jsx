import { Link } from "react-router-dom";
import {
  ArrowUpRight,
  CloudSun,
  Database,
  Lightbulb,
  MapPin,
  ShieldCheck,
  Sprout,
  TriangleAlert,
} from "lucide-react";

import PageHeader from "../components/ui/PageHeader";
import Panel from "../components/ui/Panel";
import StatCard from "../components/ui/StatCard";
import Badge from "../components/ui/Badge";
import Meter from "../components/ui/Meter";
import Note from "../components/ui/Note";
import TiltCard from "../components/ui/TiltCard";
import Scene3D from "../components/ui/Scene3D";
import { ErrorState, LoadingRows } from "../components/ui/PageState";
import useApi from "../hooks/useApi";
import { api } from "../api/client";
import "./Dashboard.css";

const STRESS_TONE = {
  Drought: "drought",
  Flood: "flood",
  Salinity: "salinity",
  Heat: "heat",
};

export default function Dashboard() {
  const stats = useApi((signal) => api.stats(signal), []);
  const gaps = useApi((signal) => api.gaps(signal), []);
  const regions = useApi((signal) => api.regions({}, signal), []);

  const stressCoverage = stats.data?.stress_coverage || {};
  const totalSeeds = stats.data?.seed_varieties || 0;

  return (
    <div className="page dashboard">
      <PageHeader
        eyebrow="Climate-resilient seed intelligence"
        title="Match India's seed diversity to a stressed region"
        description="Traditional varieties carry drought, flood, salinity and heat tolerance that is rarely searchable. This workspace maps documented traits against district climate and soil profiles — and shows the evidence, and the gaps, behind every match."
        actions={
          <>
            <Link className="btn btn-ghost" to="/seed-explorer">
              <Sprout size={16} /> Browse varieties
            </Link>
            <Link className="btn btn-primary" to="/recommendations">
              <Lightbulb size={16} /> Find a match
            </Link>
          </>
        }
      />

      <section className="hero-panel scene">
        <div className="hero-copy">
          <p className="eyebrow">Evidence before recommendation</p>
          <h2>Traits in, confidence stated, gaps named.</h2>
          <p>
            Each variety is scored on climate tolerance, soil fit, agro-climatic
            zone, rainfall regime and the strength of its recorded evidence. A
            missing trait earns no credit — it is never treated as a pass.
          </p>
          <div className="hero-badges">
            <Badge tone="lime" dot>
              {totalSeeds || "—"} varieties
            </Badge>
            <Badge tone="brand">{stats.data?.regions ?? "—"} district profiles</Badge>
            <Badge tone="neutral">
              {stats.data?.crops ?? "—"} crop groups
            </Badge>
          </div>
          <Link className="hero-link" to="/climate-map">
            Explore the climate map <ArrowUpRight size={15} />
          </Link>
        </div>
        <Scene3D />
      </section>

      <section className="stat-grid">
        <StatCard
          icon={Sprout}
          label="Variety records"
          value={stats.loading ? "—" : stats.data?.seed_varieties ?? 0}
          detail="Landraces and farmers' varieties in the curated set"
        />
        <StatCard
          icon={MapPin}
          label="District profiles"
          value={stats.loading ? "—" : stats.data?.regions ?? 0}
          detail={`Across ${stats.data?.states ?? 0} states`}
          tone="warn"
        />
        <StatCard
          icon={CloudSun}
          label="Trait links"
          value={stats.loading ? "—" : stats.data?.documented_traits ?? 0}
          detail="Variety-to-stress tolerance records with a value"
        />
        <StatCard
          icon={ShieldCheck}
          label="Avg. confidence"
          value={
            stats.loading ? "—" : `${stats.data?.average_evidence_confidence ?? 0}/100`
          }
          detail={`${stats.data?.verified_records ?? 0} records scored strong evidence`}
        />
      </section>

      {stats.error && (
        <ErrorState message={stats.error} onRetry={stats.reload} />
      )}

      <div className="grid-2">
        <Panel
          title="Trait coverage by stress"
          description="How many varieties carry a recorded tolerance for each climate stress. Uneven bars are data gaps, not biology."
          icon={CloudSun}
        >
          {stats.loading ? (
            <LoadingRows rows={4} height={34} />
          ) : (
            <div className="stack">
              {Object.entries(stressCoverage).map(([stress, count]) => (
                <Meter
                  key={stress}
                  label={stress}
                  value={count}
                  max={totalSeeds || 1}
                  display={`${count} / ${totalSeeds}`}
                />
              ))}
            </div>
          )}
        </Panel>

        <Panel
          title="Priority regions"
          description="District profiles where the documented stress pressure is highest."
          icon={MapPin}
          action={
            <Link className="btn btn-quiet" to="/climate-map">
              Map <ArrowUpRight size={14} />
            </Link>
          }
        >
          {regions.loading && <LoadingRows rows={3} height={46} />}
          {regions.error && (
            <ErrorState message={regions.error} onRetry={regions.reload} />
          )}
          {regions.data && (
            <div>
              {regions.data
                .slice()
                .sort(
                  (a, b) =>
                    (b.rainfall_variability_pct || 0) -
                    (a.rainfall_variability_pct || 0)
                )
                .slice(0, 5)
                .map((region) => (
                  <div className="data-row" key={region.id}>
                    <div className="data-row__body">
                      <strong>{region.district}</strong>
                      <span>
                        {region.state} · {region.soil_type}
                      </span>
                    </div>
                    <Badge stress={region.primary_stress}>
                      {region.primary_stress}
                    </Badge>
                  </div>
                ))}
            </div>
          )}
        </Panel>
      </div>

      <div className="grid-2">
        <Panel
          title="Where the data is thin"
          description="Uncertainty is reported alongside every recommendation, so thin records are visible before they are used."
          icon={TriangleAlert}
        >
          {gaps.loading && <LoadingRows rows={3} height={44} />}
          {gaps.error && <ErrorState message={gaps.error} onRetry={gaps.reload} />}
          {gaps.data && (
            <div className="stack">
              <div className="gap-summary">
                <div>
                  <span>Unrecorded traits</span>
                  <strong>{Math.round(gaps.data.traits_unknown_share * 100)}%</strong>
                </div>
                <div>
                  <span>Low evidence records</span>
                  <strong>{Math.round(gaps.data.low_evidence_share * 100)}%</strong>
                </div>
                <div>
                  <span>Records reviewed</span>
                  <strong>{gaps.data.total_seeds}</strong>
                </div>
              </div>
              <div className="stack gap-actions">
                {gaps.data.actions.slice(0, 3).map((action) => (
                  <p className="gap-action" key={action}>
                    <ShieldCheck size={14} />
                    {action}
                  </p>
                ))}
              </div>
            </div>
          )}
        </Panel>

        <Panel
          title="Start from a question"
          description="Three entry points into the same evidence base."
          icon={Database}
        >
          <div className="quick-links">
            <TiltCard className="quick-link" intensity={4}>
              <Link to="/seed-explorer" className="quick-link__inner">
                <span className="quick-link__icon">
                  <Sprout size={18} />
                </span>
                <strong>Is there a variety for my soil?</strong>
                <p>Filter by crop, state and stress tolerance.</p>
                <ArrowUpRight size={15} />
              </Link>
            </TiltCard>
            <TiltCard className="quick-link" intensity={4}>
              <Link to="/recommendations" className="quick-link__inner">
                <span className="quick-link__icon">
                  <Lightbulb size={18} />
                </span>
                <strong>What should grow in this district?</strong>
                <p>Rank varieties with a transparent score breakdown.</p>
                <ArrowUpRight size={15} />
              </Link>
            </TiltCard>
            <TiltCard className="quick-link" intensity={4}>
              <Link to="/ai-assistant" className="quick-link__inner">
                <span className="quick-link__icon">
                  <ShieldCheck size={18} />
                </span>
                <strong>What does the evidence say?</strong>
                <p>Ask grounded questions about traits and sources.</p>
                <ArrowUpRight size={15} />
              </Link>
            </TiltCard>
          </div>
        </Panel>
      </div>

      <Note title="How to read this prototype">
        Variety traits, district climate normals and soil profiles are curated
        from published landrace evaluations, gene-bank records and IMD/NBSS
        summaries. Scores are a screening aid, not a field trial result, and must
        be confirmed with the attached source before any sowing decision.
      </Note>
    </div>
  );
}
