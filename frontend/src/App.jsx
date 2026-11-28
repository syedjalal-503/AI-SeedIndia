import { Navigate, Route, Routes } from "react-router-dom";
import DashboardLayout from "./components/layout/DashboardLayout";

function Dashboard() {
  return (
    <div>
      <h1>Welcome to AI-SeedIndia 🌱</h1>
      <p>Your traditional seed intelligence platform.</p>
    </div>
  );
}

function SeedExplorer() {
  return <h1>🌱 Seed Explorer</h1>;
}

function ClimateMap() {
  return <h1>🗺️ Climate Map</h1>;
}

function Recommendations() {
  return <h1>💡 AI Recommendations</h1>;
}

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
