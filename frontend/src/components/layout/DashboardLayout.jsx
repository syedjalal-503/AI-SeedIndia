import Sidebar from "./Sidebar";
import Header from "./Header";
import CompareBar from "../ui/CompareBar";
import CompareDrawer from "../ui/CompareDrawer";
import OnboardingTour from "../ui/OnboardingTour";
import PrototypeBanner from "../ui/PrototypeBanner";
import { useApp } from "../../context/AppContext.jsx";

export default function DashboardLayout({ children }) {
  const { view } = useApp();

  return (
    <div className={`app-layout ${view}-mode`}>
      <Sidebar />
      <div className="beej-main">
        <Header />
        <main className="beej-content">
          <PrototypeBanner compact />
          {children}
        </main>
      </div>
      <CompareBar />
      <CompareDrawer />
      <OnboardingTour />
    </div>
  );
}
