import { scoreLabel } from "../../services/scoring.js";

const MAXIMA = {
  traitPoints: 40,
  climatePoints: 25,
  soilPoints: 15,
  evidencePoints: 20,
};

/**
 * Full score breakdown. Every recommendation must expose this, so a farmer or
 * planner can see why a variety ranked where it did.
 */
export default function ScoreBreakdown({ result, total = true }) {
  if (!result) return null;
  const rows = Object.keys(MAXIMA);

  return (
    <div className="breakdown">
      {rows.map((key) => (
        <div className="breakdown-row" key={key}>
          <span className="label">{scoreLabel(key)}</span>
          <span className="value">
            {result[key]}/{MAXIMA[key]}
          </span>
          <div className="breakdown-track" aria-hidden="true">
            <span style={{ width: `${(result[key] / MAXIMA[key]) * 100}%` }} />
          </div>
        </div>
      ))}
      {total && (
        <div className="breakdown-total">
          <span>
            Weighted match score <span className="badge badge-estimate">Estimate</span>
          </span>
          <strong>{result.score}/100</strong>
        </div>
      )}
    </div>
  );
}
