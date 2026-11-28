const STRESSES = ["drought", "flood", "salinity", "heat"];

export default function TraitGrid({ traits }) {
  return (
    <div className="trait-grid">
      {STRESSES.map((stress) => {
        const level = traits?.[stress] || "unknown";
        return (
          <div className="trait" key={stress} data-level={level}>
            <span>{stress}</span>
            <strong>{level === "unknown" ? "No record" : level}</strong>
          </div>
        );
      })}
    </div>
  );
}
