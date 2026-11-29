import { X } from "lucide-react";
import { useApp } from "../../context/AppContext.jsx";
import { VARIETY_MAP, TRAIT_LABELS, citedEvidence } from "../../data/index.js";
import { evidenceConfidence, findGaps } from "../../services/scoring.js";
import ConfidenceMeter from "./ConfidenceMeter.jsx";
import GapList from "./GapList.jsx";
import TraitTags from "./TraitTags.jsx";

function stressTraits(variety) {
  return (variety.traits || []).filter(
    (t) => !["aroma", "nutrition"].includes(t.type) && t.level !== "Unknown",
  );
}

/** Side-by-side comparison for up to three varieties. */
export default function CompareDrawer() {
  const { compareOpen, setCompareOpen, compareIds } = useApp();
  if (!compareOpen) return null;

  const varieties = compareIds.map((id) => VARIETY_MAP[id]).filter(Boolean);
  if (!varieties.length) return null;

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label="Compare varieties" onClick={() => setCompareOpen(false)}>
      <div className="modal" onClick={(event) => event.stopPropagation()}>
        <div className="modal-head">
          <div>
            <p className="eyebrow">Compare mode</p>
            <h2>{varieties.map((v) => v.name).join(" · ")}</h2>
          </div>
          <button type="button" className="btn btn-icon" onClick={() => setCompareOpen(false)} aria-label="Close comparison">
            <X size={18} />
          </button>
        </div>

        <div className="table-wrap">
          <table className="data compare-table">
            <tbody>
              <tr>
                <th scope="row">Crop</th>
                {varieties.map((v) => <td key={v.id}>{v.crop}</td>)}
              </tr>
              <tr>
                <th scope="row">Status</th>
                {varieties.map((v) => <td key={v.id}><span className="badge badge-status">{v.status}</span></td>)}
              </tr>
              <tr>
                <th scope="row">States</th>
                {varieties.map((v) => <td key={v.id}>{v.states.join(", ")}</td>)}
              </tr>
              <tr>
                <th scope="row">Stress traits</th>
                {varieties.map((v) => <td key={v.id}><TraitTags traits={stressTraits(v)} limit={8} /></td>)}
              </tr>
              <tr>
                <th scope="row">Evidence confidence</th>
                {varieties.map((v) => <td key={v.id}><ConfidenceMeter compact confidence={evidenceConfidence(v)} /></td>)}
              </tr>
              <tr>
                <th scope="row">Sources</th>
                {varieties.map((v) => (
                  <td key={v.id}>
                    {citedEvidence(v).length ? (
                      <ul className="compare-sources">
                        {citedEvidence(v).map((e) => (
                          <li key={e.id}>
                            <strong>{e.source_name}</strong>
                            <span className="small muted">{e.source_type} · {e.strength}</span>
                          </li>
                        ))}
                      </ul>
                    ) : (
                      <span className="badge badge-low">None attached</span>
                    )}
                  </td>
                ))}
              </tr>
              <tr>
                <th scope="row">Data gaps</th>
                {varieties.map((v) => <td key={v.id}><GapList gaps={findGaps(v)} /></td>)}
              </tr>
              <tr>
                <th scope="row">Description</th>
                {varieties.map((v) => <td key={v.id} className="small">{v.description}</td>)}
              </tr>
            </tbody>
          </table>
        </div>

        <p className="small muted" style={{ marginTop: 12 }}>
          Comparison uses only stored prototype records. A missing {TRAIT_LABELS.salinity.toLowerCase()} or drought
          rating is shown as unknown, not as absence of tolerance.
        </p>
      </div>
    </div>
  );
}
