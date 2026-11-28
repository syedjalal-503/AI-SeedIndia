import { Link, useLocation } from "react-router-dom";
import { FlaskConical, UserRound } from "lucide-react";
import { useApp } from "../../context/AppContext.jsx";
import EvidenceBadge from "../ui/EvidenceBadge.jsx";

const TITLES = {
  "/dashboard": "Dashboard",
  "/climate-match": "Climate Match Finder",
  "/explorer": "Variety Explorer",
  "/recommendations": "Match Finder",
  "/breeding": "Breeding Parent Finder",
  "/assistant": "AI Seed Advisor",
  "/contribute": "Contribute Data",
};

export default function Header() {
  const { pathname } = useLocation();
  const { view, setView } = useApp();
  const title = pathname.startsWith("/explorer")
    ? "Variety Explorer"
    : TITLES[pathname] || "Dashboard";

  return (
    <header className="beej-header">
      <div className="beej-breadcrumb">
        <Link to="/dashboard" style={{ color: "inherit", textDecoration: "none" }}>
          AI-SeedIndia
        </Link>
        <span aria-hidden="true">/</span>
        <strong>{title}</strong>
      </div>

      <div className="beej-header-actions">
        <EvidenceBadge level="Low" />
        <div className="view-toggle" role="group" aria-label="Choose a view">
          <button
            type="button"
            className={view === "farmer" ? "on" : ""}
            aria-pressed={view === "farmer"}
            onClick={() => setView("farmer")}
            title="Simple language, larger buttons, less technical detail"
          >
            <UserRound size={14} aria-hidden="true" /> Farmer
          </button>
          <button
            type="button"
            className={view === "researcher" ? "on" : ""}
            aria-pressed={view === "researcher"}
            onClick={() => setView("researcher")}
            title="Full evidence tables, scores and sources"
          >
            <FlaskConical size={14} aria-hidden="true" /> Researcher
          </button>
        </div>
      </div>
    </header>
  );
}
