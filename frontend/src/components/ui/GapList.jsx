import { AlertTriangle, CheckCircle2 } from "lucide-react";

/** Plain-language list of what is missing. Never hidden behind a toggle. */
export default function GapList({ gaps = [], title = "What is missing", emptyText = "No gap flags raised by the current rules. This does not mean the record is verified." }) {
  const ok = gaps.length === 0;
  return (
    <div className={`gaps ${ok ? "ok" : ""}`}>
      <div className="gaps-head">
        {ok ? <CheckCircle2 size={14} /> : <AlertTriangle size={14} />}
        {ok ? "Gap check" : title}
      </div>
      {ok ? (
        <p className="small">{emptyText}</p>
      ) : (
        <ul>
          {gaps.map((gap, index) => (
            <li key={`${gap.code || "gap"}-${index}`}>{gap.label || gap}</li>
          ))}
        </ul>
      )}
    </div>
  );
}
