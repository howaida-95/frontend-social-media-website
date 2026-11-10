import { useState } from "react";
import { Outlet } from "react-router-dom";
import Navbar from "@/layout/Navbar";
import Sidebar from "@/layout/Sidebar";
import ErrorBoundary from "@/components/error-boundary/ErrorBoundary";

const MainLayout = () => {
  const [mobileOpen, setMobileOpen] = useState(false);

  return (
    <div className="fixed inset-0 flex overflow-hidden bg-(--color-surface-muted)">
      <Sidebar mobileOpen={mobileOpen} onClose={() => setMobileOpen(false)} />
      <div className="flex h-full min-h-0 min-w-0 flex-1 flex-col">
        <Navbar onMenuClick={() => setMobileOpen(true)} />
        <main className="min-h-0 flex-1 overflow-y-auto p-4 lg:p-6">
          <ErrorBoundary>
            <Outlet />
          </ErrorBoundary>
        </main>
      </div>
    </div>
  );
};

export default MainLayout;