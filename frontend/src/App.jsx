import { Navigate, Route, Routes } from "react-router-dom";
import DashboardLayout from "./components/layout/DashboardLayout";
import Dashboard from "./pages/Dashboard";
import SeedExplorer from "./pages/SeedExplorer";
import Recommendations from "./pages/Recommendations";
import ClimateMap from "./pages/ClimateMap";
import AIAssistant from "./pages/AIAssistant";
import AgriCycle from "./pages/AgriCycle";

export default function App() {
  return (
    <DashboardLayout>
      <Routes>
        <Route path="/" element={<Navigate to="/dashboard" replace />} />
        <Route path="/dashboard" element={<Dashboard />} />
        <Route path="/seed-explorer" element={<SeedExplorer />} />
        <Route path="/climate-map" element={<ClimateMap />} />
        <Route path="/recommendations" element={<Recommendations />} />
        <Route path="/ai-assistant" element={<AIAssistant />} />
        <Route path="/agricycle" element={<AgriCycle />} />
        <Route path="*" element={<Navigate to="/dashboard" replace />} />
      </Routes>
    </DashboardLayout>
  );
}
