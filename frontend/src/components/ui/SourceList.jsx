import { BookOpen, ExternalLink } from "lucide-react";

/** Evidence records with their honest strength labels. */
export default function SourceList({ evidence = [], title = "Evidence and sources" }) {
  if (!evidence.length) {
    return (
      <div className="gaps">
        <div className="gaps-head">No sources attached</div>
        <p className="small">This record has no evidence entry yet, so it must not be used for a recommendation.</p>
      </div>
    );
  }

  return (
    <div className="stack-sm">
      <h4 className="inline" style={{ margin: 0, fontSize: 13 }}>
        <BookOpen size={14} /> {title}
      </h4>
      <div className="table-wrap">
        <table className="data">
          <thead>
            <tr>
              <th>Source</th>
              <th>Type</th>
              <th>Year</th>
              <th>Strength</th>
            </tr>
          </thead>
          <tbody>
            {evidence.map((item) => (
              <tr key={item.id}>
                <td>
                  <strong>{item.source_name}</strong>
                  <div className="small muted">{item.citation}</div>
                  {item.url && (
                    <a className="small inline" href={item.url} target="_blank" rel="noreferrer">
                      Open source <ExternalLink size={11} />
                    </a>
                  )}
                </td>
                <td>{item.source_type}</td>
                <td>{item.year || "Not recorded"}</td>
                <td>
                  <span
                    className={`badge ${
                      item.strength === "Field-trial verified"
                        ? "badge-high"
                        : item.strength === "Documented"
                          ? "badge-medium"
                          : "badge-low"
                    }`}
                  >
                    {item.strength}
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
