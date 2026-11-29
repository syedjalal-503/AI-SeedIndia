import { TRAIT_SHORT } from "../../data/index.js";

/** Compact trait chips; unknown levels stay visibly grey, never implied as good. */
export default function TraitTags({ traits = [], include = null, limit = 6 }) {
  const shown = traits
    .filter((t) => (include ? include.includes(t.type) : true))
    .slice(0, limit);

  if (!shown.length) return <span className="small muted">No stress traits recorded</span>;

  return (
    <div className="trait-tags">
      {shown.map((trait) => (
        <span
          key={`${trait.type}-${trait.level}`}
          className={`trait-tag ${trait.level.toLowerCase()}`}
          title={`${TRAIT_SHORT[trait.type] || trait.type}: ${trait.level}`}
        >
          {TRAIT_SHORT[trait.type] || trait.type}
          {" · "}
          {trait.level}
        </span>
      ))}
    </div>
  );
}
