export default function Meter({ label, value, max = 100, display }) {
  const percentage = Math.max(0, Math.min(100, (value / max) * 100));
  return (
    <div className="meter">
      <div className="meter-label">
        <span>{label}</span>
        <strong>{display ?? `${Math.round(percentage)}%`}</strong>
      </div>
      <div
        className="meter-track"
        role="progressbar"
        aria-valuenow={Math.round(value)}
        aria-valuemin={0}
        aria-valuemax={max}
        aria-label={label}
      >
        <div className="meter-fill" style={{ width: `${percentage}%` }} />
      </div>
    </div>
  );
}
