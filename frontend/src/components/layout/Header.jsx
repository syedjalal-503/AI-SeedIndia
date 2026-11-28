import { Search, Bell, UserRound } from "lucide-react";

export default function Header() {
  return (
    <header className="top-header">
      <div className="breadcrumb">
        <span>AI-SeedIndia</span>
        <span>/</span>
        <strong>Dashboard</strong>
      </div>

      <div className="header-actions">
        <div className="search-box">
          <Search size={17} />
          <input placeholder="Search seeds, regions..." />
        </div>

        <button className="icon-button" aria-label="Notifications">
          <Bell size={19} />
        </button>

        <div className="user-avatar">
          <UserRound size={19} />
        </div>
      </div>
    </header>
  );
}

