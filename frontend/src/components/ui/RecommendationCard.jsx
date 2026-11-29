import { Link } from "react-router-dom";
import { ArrowUpRight, GitCompareArrows, MapPin, Sprout } from "lucide-react";
import { useApp } from "../../context/AppContext.jsx";
import { TRAIT_LABELS, citedEvidence, traitsOfType } from "../../data/index.js";
import { findGaps, evidenceConfidence } from "../../services/scoring.js";
import ConfidenceMeter from "./ConfidenceMeter.jsx";
import EvidenceBadge from "./EvidenceBadge.jsx";
import GapList from "./GapList.jsx";
import ScoreBreakdown from "./ScoreBreakdown.jsx";
import SourceList from "./SourceList.jsx";
import TraitTags from "./TraitTags.jsx";

/** One ranked recommendation with score, evidence, gaps and sources together. */
export default function RecommendationCard({ result, rank, stress, region }) {
  const { compareIds, toggleCompare, maxCompare } = useApp();
  const { variety } = result;
  const compared = compareIds.includes(variety.id);
  const trait = result.trait || traitsOfType(variety, stress)[0];
  const gaps = result.gaps?.length ? result.gaps : findGaps(variety, region, stress);
  const confidence = result.confidence || evidenceConfidence(variety, trait);

  return (
    <article className="result-card card" aria-label={`Recommendation ${rank}: ${variety.name}`}>
      <div className="result-top">
        <div className="result-rank" aria-hidden="true">{rank}</div>
        <div className="result-title">
          <h3>
            {variety.name}
            <span className="badge badge-status">{variety.status}</span>
            {variety.stress_data_status && <span className="badge badge-low">No usable stress rating</span>}
          </h3>
          <p className="small muted inline">
            <Sprout size={12} /> {variety.crop}
            {variety.local_names?.length ? ` · also called ${variety.local_names.join(", ")}` : ""}
          </p>
          <p className="small muted inline">
            <MapPin size={12} /> Origin: {result.origin ? `${result.origin.district}, ${result.origin.state}` : variety.states.join(", ")}
          </p>
        </div>
        <div className="result-score">
          <strong>{result.score}</strong>
          <span>/100</span>
          {result.isEstimate && <span className="badge badge-estimate">Estimate</span>}
        </div>
      </div>

      <div className="result-body">
        <div className="result-main">
          {trait ? (
            <p className="match-line">
              Recorded <strong>{TRAIT_LABELS[stress]}</strong> tolerance:{" "}
              <strong>{trait.level}</strong>.{" "}
              {region && (
                <>
                  Climate similarity with {region.district} is{" "}
                  <strong>{Math.round((result.climateDetail?.total || 0) * 100)}%</strong> (estimate).
                </>
              )}
            </p>
          ) : (
            <p className="match-line">No {TRAIT_LABELS[stress]} record for this variety. It is shown because of its crop and origin only.</p>
          )}

          <TraitTags traits={variety.traits} />

          <div className="result-evidence research-only">
            <div className="result-evidence-head">
              <span>Matched claim evidence</span>
              {result.matchedEvidence ? (
                <EvidenceBadge
                  level={
                    ["Field-trial verified", "Documented"].includes(result.matchedEvidence.strength)
                      ? "Medium"
                      : "Low"
                  }
                  showLabel={false}
                />
              ) : (
                <span className="badge badge-low">No evidence</span>
              )}
            </div>
            <p className="small muted">
              {result.matchedEvidence
                ? `${result.matchedEvidence.strength} · ${result.matchedEvidence.source_type} · ${result.matchedEvidence.source_name}`
                : "No source is attached to this stress claim."}
            </p>
          </div>

          <ConfidenceMeter confidence={confidence} />

          <GapList gaps={gaps} />

          <div className="result-actions">
            <Link className="btn btn-sm" to={`/assistant?variety=${variety.id}${region ? `&region=${region.id}` : ""}&stress=${stress}`}>
              Ask the advisor <ArrowUpRight size={13} />
            </Link>
            <button
              type="button"
              className={`btn btn-sm ${compared ? "btn-gold" : ""}`}
              onClick={() => toggleCompare(variety.id)}
              disabled={!compared && compareIds.length >= maxCompare}
              aria-pressed={compared}
            >
              <GitCompareArrows size={13} />
              {compared ? "In compare" : "Compare"}
            </button>
          </div>

          <details className="research-only source-details">
            <summary>Show sources ({citedEvidence(variety).length})</summary>
            <div style={{ marginTop: 9 }}>
              <SourceList evidence={citedEvidence(variety)} />
            </div>
          </details>
        </div>

        <aside className="result-side research-only">
          <ScoreBreakdown result={result} />
        </aside>
      </div>
    </article>
  );
}
