import { NavLink } from "react-router-dom";
import {
  LayoutDashboard,
  Map,
  Sprout,
  Combine,
  BrainCircuit,
  Upload,
  Wheat,
} from "lucide-react";

const menuItems = [
  { name: "Dashboard", path: "/dashboard", icon: LayoutDashboard },
  { name: "Seed Combiner", path: "/combiner", icon: Combine },
  { name: "Climate Map", path: "/climate-match", icon: Map },
  { name: "Variety Explorer", path: "/explorer", icon: Sprout },
  { name: "Seed Advisor", path: "/assistant", icon: BrainCircuit },
  { name: "Contribute Data", path: "/contribute", icon: Upload },
];

export default function Sidebar() {
  return (
    <aside className="beej-sidebar">
      <div className="beej-brand">
        <div className="beej-brand-mark">
          <Wheat size={24} aria-hidden="true" />
        </div>
        <div>
          <h2>AI-SeedIndia</h2>
          <span>Seed · Climate · Evidence</span>
        </div>
      </div>

      <p className="beej-menu-label">Workspace</p>
      <nav className="beej-nav" aria-label="Main navigation">
        {menuItems.map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.path}
              to={item.path}
              className={({ isActive }) => (isActive ? "active" : "")}
            >
              <Icon size={18} aria-hidden="true" />
              <span>{item.name}</span>
            </NavLink>
          );
        })}
      </nav>

      <div className="beej-nav-note">
        <strong>Prototype dataset</strong>
        30 varieties · 34 regions · sourced pairings. Every score carries its evidence and gaps.
      </div>
    </aside>
  );
}
