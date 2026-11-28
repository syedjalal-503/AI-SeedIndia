import { Suspense, lazy } from "react";
import { Navigate, Route, Routes } from "react-router-dom";
import { AppProvider } from "./context/AppContext.jsx";
import DashboardLayout from "./components/layout/DashboardLayout";
import Dashboard from "./pages/Dashboard";

// Leaflet and Recharts are heavy; load the secondary pages only when visited.
const Explorer = lazy(() => import("./pages/Explorer"));
const ClimateMatch = lazy(() => import("./pages/ClimateMatch"));
const Recommendations = lazy(() => import("./pages/Recommendations"));
const BreedingParentFinder = lazy(() => import("./pages/BreedingParentFinder"));
const AIAssistant = lazy(() => import("./pages/AIAssistant"));
const Contribute = lazy(() => import("./pages/Contribute"));

function PageFallback() {
  return (
    <div className="stack" aria-label="Loading page">
      <div className="skeleton" style={{ height: 30, width: "42%" }} />
      <div className="skeleton" style={{ height: 14, width: "68%" }} />
      <div className="card">
        <div className="skeleton" style={{ height: 120 }} />
      </div>
    </div>
  );
}

export default function App() {
  return (
    <AppProvider>
      <DashboardLayout>
        <Suspense fallback={<PageFallback />}>
          <Routes>
            <Route path="/" element={<Navigate to="/dashboard" replace />} />
            <Route path="/dashboard" element={<Dashboard />} />
            <Route path="/climate-match" element={<ClimateMatch />} />
            <Route path="/explorer" element={<Explorer />} />
            <Route path="/explorer/:varietyId" element={<Explorer />} />
            <Route path="/recommendations" element={<Recommendations />} />
            <Route path="/breeding" element={<BreedingParentFinder />} />
            <Route path="/assistant" element={<AIAssistant />} />
            <Route path="/contribute" element={<Contribute />} />
            <Route path="*" element={<Navigate to="/dashboard" replace />} />
          </Routes>
        </Suspense>
      </DashboardLayout>
    </AppProvider>
  );
}
