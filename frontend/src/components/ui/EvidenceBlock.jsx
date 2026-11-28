import { BookMarked, FileWarning } from "lucide-react";
import Badge from "./Badge";

export default function EvidenceBlock({ evidence, gaps = [], compact = false }) {
  if (!evidence) return null;
  const { source, type, year, confidence, level } = evidence;

  return (
    <div className={`evidence ${compact ? "evidence--compact" : ""}`}>
      <div className="evidence__head">
        <span className="evidence__icon">
          <BookMarked size={15} />
        </span>
        <div>
          <strong>{source || "No source attached"}</strong>
          <p>
            {type || "unrecorded"}
            {year ? ` · ${year}` : ""}
          </p>
        </div>
        <Badge evidence={level}>{confidence}/100 confidence</Badge>
      </div>

      {gaps.length > 0 && (
        <ul className="evidence__gaps">
          {gaps.map((gap) => (
            <li key={gap}>
              <FileWarning size={13} />
              <span>{gap}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
