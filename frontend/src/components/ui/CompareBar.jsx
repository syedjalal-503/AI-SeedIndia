import { X, GitCompareArrows } from "lucide-react";
import { useApp } from "../../context/AppContext.jsx";
import { VARIETY_MAP } from "../../data/index.js";

/** Floating bar showing the compare tray (up to 3 varieties). */
export default function CompareBar() {
  const { compareIds, removeCompare, clearCompare, setCompareOpen } = useApp();
  if (!compareIds.length) return null;

  return (
    <div className="compare-bar" role="region" aria-label="Selected varieties to compare">
      <div className="compare-bar-list">
        {compareIds.map((id) => (
          <span className="compare-chip" key={id}>
            {VARIETY_MAP[id]?.name || id}
            <button type="button" onClick={() => removeCompare(id)} aria-label={`Remove ${VARIETY_MAP[id]?.name} from comparison`}>
              <X size={12} />
            </button>
          </span>
        ))}
        {compareIds.length < 3 && (
          <span className="small" style={{ color: "#b9cbbb", alignSelf: "center" }}>
            Add {3 - compareIds.length} more
          </span>
        )}
      </div>
      <button type="button" className="btn btn-sm btn-gold" onClick={() => setCompareOpen(true)} disabled={compareIds.length < 2}>
        <GitCompareArrows size={13} /> Compare
      </button>
      <button type="button" className="btn btn-sm" onClick={clearCompare}>
        Clear
      </button>
    </div>
  );
}
