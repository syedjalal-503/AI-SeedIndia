import { NavLink } from "react-router-dom";
import {
  LayoutDashboard,
  Sprout,
  Map,
  BrainCircuit,
  FlaskConical,
  Lightbulb,
} from "lucide-react";

const menuItems = [
  { name: "Dashboard", path: "/dashboard", icon: LayoutDashboard },
  { name: "Seed Explorer", path: "/seed-explorer", icon: Sprout },
  { name: "Climate Map", path: "/climate-map", icon: Map },
  { name: "AI Recommendations", path: "/recommendations", icon: Lightbulb },
  { name: "AI Assistant", path: "/ai-assistant", icon: BrainCircuit },
  { name: "Research Hub", path: "/research", icon: FlaskConical },
];

export default function Sidebar() {
  return (
    <aside className="sidebar">
      <div className="brand">
        <div className="brand-icon">
          <Sprout size={25} />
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
              className={({ isActive }) =>
                `nav-item ${isActive ? "active" : ""}`
              }
            >
              <Icon size={19} />
              <span>{item.name}</span>
            </NavLink>
          );
        })}
      </nav>

      <div className="sidebar-footer">
        <div className="status-dot" />
        <span>Prototype environment</span>
      </div>
    </aside>
  );
}
