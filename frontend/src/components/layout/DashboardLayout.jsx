import Sidebar from "./Sidebar";
import Header from "./Header";
import "./layout.css";

export default function DashboardLayout({ children }) {
  return (
    <div className="app-layout">
      <Sidebar />

      <div className="main-area">
        <Header />
        <main className="page-content">{children}</main>
      </div>
    </div>
  );
}
