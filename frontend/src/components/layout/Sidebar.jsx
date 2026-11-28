import { NavLink } from "react-router-dom";
import {
  LayoutDashboard,
  Sprout,
  Map,
  Lightbulb,
  BrainCircuit,
  Recycle,
} from "lucide-react";

const menuItems = [
  { name: "Dashboard", path: "/dashboard", icon: LayoutDashboard },
  { name: "Seed Explorer", path: "/seed-explorer", icon: Sprout },
  { name: "Climate Map", path: "/climate-map", icon: Map },
  { name: "Recommendations", path: "/recommendations", icon: Lightbulb },
  { name: "Assistant", path: "/ai-assistant", icon: BrainCircuit },
  { name: "AgriCycle", path: "/agricycle", icon: Recycle },
];

export default function Sidebar() {
  return (
    <aside className="sidebar">
      <div className="brand">
        <div className="brand-icon">
          <Sprout size={23} />
        </div>
        <div>
          <h2>AI-SeedIndia</h2>
          <span>SEED INTELLIGENCE</span>
        </div>
      </div>

      <p className="menu-label">WORKSPACE</p>

      <nav className="sidebar-nav">
        {menuItems.map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.path}
              to={item.path}
              className={({ isActive }) => `nav-item ${isActive ? "active" : ""}`}
            >
              <Icon size={18} />
              <span>{item.name}</span>
            </NavLink>
          );
        })}
      </nav>

      <div className="sidebar-panel">
        <p>
          <span className="status-dot" />
          Curated dataset
        </p>
        <span>
          Landrace and farmers' variety records, each with a trait set, source
          and evidence level.
        </span>
      </div>
    </aside>
  );
}
