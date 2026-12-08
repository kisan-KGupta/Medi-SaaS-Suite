import { useState, useEffect } from "react";
import { Sidebar } from "./Sidebar";
import { Header } from "./Header";
import { cn } from "@/lib/utils";

export function AppLayout({ children }: { children: React.ReactNode }) {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [sidebarHidden, setSidebarHidden] = useState(() => {
    try {
      return localStorage.getItem("pharmacy_sidebar_hidden") === "true";
    } catch {
      return false;
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem("pharmacy_sidebar_hidden", String(sidebarHidden));
    } catch {
      // ignore storage errors
    }
  }, [sidebarHidden]);

  return (
    <div className="min-h-screen bg-background">
      <Sidebar
        open={sidebarOpen}
        onClose={() => setSidebarOpen(false)}
        hidden={sidebarHidden}
        onToggleHide={() => setSidebarHidden((prev) => !prev)}
      />

      {/* Main content — offset by sidebar width on large screens unless hidden */}
      <div
        className={cn(
          "flex min-h-screen flex-col transition-[margin] duration-300 ease-in-out",
          sidebarHidden ? "lg:ml-0" : "lg:ml-64"
        )}
      >
        <Header
          onMenuClick={() => setSidebarOpen(true)}
          sidebarHidden={sidebarHidden}
          onToggleSidebar={() => setSidebarHidden((prev) => !prev)}
        />
        <main className="flex-1 overflow-auto p-4 md:p-6">{children}</main>
      </div>
    </div>
  );
}
