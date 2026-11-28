import { Navigate, Route, Routes } from "react-router-dom";
import DashboardLayout from "./components/layout/DashboardLayout";
import Dashboard from "./pages/Dashboard";
import SeedExplorer from "./pages/SeedExplorer";
import Recommendations from "./pages/Recommendations";
import ClimateMap from "./pages/ClimateMap";


function AIAssistant() {
  return <h1>🤖 AI Assistant</h1>;
}

function Research() {
  return <h1>🔬 Research Hub</h1>;
}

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
        <Route path="/research" element={<Research />} />
        <Route path="*" element={<Navigate to="/dashboard" replace />} />
      </Routes>
    </DashboardLayout>
  );
}
