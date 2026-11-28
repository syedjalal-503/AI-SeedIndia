const STRESS_TONE = {
  drought: "drought",
  flood: "flood",
  salinity: "salinity",
  heat: "heat",
};

const EVIDENCE_TONE = {
  strong: "brand",
  moderate: "lime",
  limited: "warn",
  none: "warn",
};

export default function Badge({ children, tone = "neutral", stress, evidence, dot }) {
  const resolved =
    (stress && STRESS_TONE[stress.toLowerCase()]) ||
    (evidence && EVIDENCE_TONE[evidence]) ||
    tone;

  return (
    <span className={`badge badge-${resolved}`}>
      {dot && <span className="chip-dot" />}
      {children}
    </span>
  );
}
