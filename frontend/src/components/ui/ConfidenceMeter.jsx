import EvidenceBadge from "./EvidenceBadge";

/**
 * "How sure are we?" meter. Always shown next to a recommendation or variety.
 */
export default function ConfidenceMeter({ confidence, label = "How sure are we?", compact = false }) {
  if (!confidence) return null;
  const level = confidence.level || "Low";
  return (
    <div className="confidence">
      <div className="confidence-head">
        <span>{label}</span>
        <EvidenceBadge level={level} />
      </div>
      <div
        className={`meter meter-${level.toLowerCase()}`}
        role="meter"
        aria-label={`Evidence confidence: ${level}`}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={confidence.score || 0}
      >
        <span style={{ width: `${confidence.score || 0}%` }} />
      </div>
      {!compact && confidence.reason && (
        <p className="confidence-reason">{confidence.reason}</p>
      )}
    </div>
  );
}
