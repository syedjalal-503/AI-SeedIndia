import { RotateCcw, ServerCrash } from "lucide-react";

export function LoadingRows({ rows = 3, height = 78 }) {
  return (
    <div className="stack" aria-hidden="true">
      {Array.from({ length: rows }).map((_, index) => (
        <div className="skeleton" style={{ height }} key={index} />
      ))}
    </div>
  );
}

export function ErrorState({ message, onRetry }) {
  return (
    <div className="empty">
      <span className="empty-icon">
        <ServerCrash size={24} />
      </span>
      <h3>Seed data service unavailable</h3>
      <p>{message}</p>
      {onRetry && (
        <button type="button" className="btn btn-ghost" onClick={onRetry}>
          <RotateCcw size={15} /> Try again
        </button>
      )}
    </div>
  );
}
