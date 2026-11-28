import { useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { Bell, Search, UserRound } from "lucide-react";

const TITLES = {
  "/dashboard": "Dashboard",
  "/seed-explorer": "Seed Explorer",
  "/climate-map": "Climate Map",
  "/recommendations": "Recommendations",
  "/ai-assistant": "Assistant",
  "/agricycle": "AgriCycle",
};

export default function Header() {
  const location = useLocation();
  const navigate = useNavigate();
  const [term, setTerm] = useState("");

  const current = TITLES[location.pathname] || "Dashboard";

  const handleSubmit = (event) => {
    event.preventDefault();
    const query = term.trim();
    navigate(query ? `/seed-explorer?q=${encodeURIComponent(query)}` : "/seed-explorer");
    setTerm("");
  };

  return (
    <header className="top-header">
      <div className="breadcrumb">
        <span>AI-SeedIndia</span>
        <span>/</span>
        <strong>{current}</strong>
      </div>

      <div className="header-actions">
        <form className="search-box" onSubmit={handleSubmit} role="search">
          <Search size={15} />
          <input
            value={term}
            onChange={(event) => setTerm(event.target.value)}
            placeholder="Search varieties, crops, states"
            aria-label="Search varieties"
          />
        </form>

        <button type="button" className="icon-button" aria-label="Notifications">
          <Bell size={17} />
        </button>

        <div className="user-avatar" title="Prototype workspace">
          <UserRound size={17} />
        </div>
      </div>
    </header>
  );
}
