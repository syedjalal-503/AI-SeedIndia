export default function ScoreDial({ score, max = 100, label = "Suitability" }) {
  const radius = 34;
  const circumference = 2 * Math.PI * radius;
  const ratio = Math.max(0, Math.min(1, score / max));
  const offset = circumference * (1 - ratio);

  return (
    <div className="score-dial" title={`${score} of ${max} points`}>
      <svg viewBox="0 0 84 84" role="img" aria-label={`${label} ${score} of ${max}`}>
        <defs>
          <linearGradient id="dialGradient" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#2f7d51" />
            <stop offset="100%" stopColor="#c8f169" />
          </linearGradient>
        </defs>
        <circle className="score-dial__track" cx="42" cy="42" r={radius} />
        <circle
          className="score-dial__fill"
          cx="42"
          cy="42"
          r={radius}
          strokeDasharray={circumference}
          strokeDashoffset={offset}
        />
      </svg>
      <div className="score-dial__value">
        <strong>{Math.round(score)}</strong>
        <span>/{max}</span>
      </div>
    </div>
  );
}
