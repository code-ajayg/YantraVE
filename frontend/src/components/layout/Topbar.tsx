"use client";

import { Bell, Search, HelpCircle, ChevronDown, Menu, Sun, Moon } from "lucide-react";
import { useSidebar } from "@/lib/sidebar-context";
import { useTheme } from "@/lib/sidebar-context";
import { usePathname } from "next/navigation";

const pageTitles: Record<string, string> = {
  "/": "Dashboard",
  "/vms": "Virtual Machines",
  "/nodes": "Hosts & Nodes",
  "/clusters": "Clusters",
  "/storage": "Storage",
  "/networking": "Networking",
  "/monitoring": "Monitoring",
  "/alerts": "Alerts & Events",
  "/tasks": "Tasks & Jobs",
  "/users": "Users & Roles",
  "/security": "Security & Audit",
  "/api": "API Management",
  "/settings": "System Settings",
  "/templates": "Templates & Images",
  "/snapshots": "Snapshots",
  "/migration": "Migration",
  "/ha": "High Availability",
  "/backup": "Backup & Recovery",
};

export function Topbar() {
  const pathname = usePathname();
  const { toggle } = useSidebar();
  const { theme, setTheme } = useTheme();
  const title = pageTitles[pathname] || "ItyantraVE";

  return (
    <header className="flex h-14 items-center justify-between border-b border-border bg-surface px-4 shadow-sm">
      <div className="flex items-center gap-3">
        <button onClick={toggle} className="lg:hidden text-sidebar-text-muted hover:text-sidebar-text">
          <Menu className="h-5 w-5" />
        </button>
        <nav className="flex items-center gap-1 text-xs text-sidebar-text-muted">
          <span className="text-sidebar-text">ItyantraVE</span>
          <span>/</span>
          <span className="font-medium text-sidebar-text">{title}</span>
        </nav>
      </div>

      <div className="flex items-center gap-2">
        {/* Search */}
        <div className="relative hidden md:block">
          <Search className="absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-sidebar-text-muted" />
          <input
            type="text"
            placeholder="Search VMs, nodes..."
            className="h-8 w-56 rounded-lg border border-border bg-surface pl-8 pr-3 text-sm placeholder:text-sidebar-text-muted focus:border-primary focus:bg-surface focus:outline-none focus:ring-2 focus:ring-primary/20"
          />
        </div>

        {/* Cluster selector */}
        <button className="hidden sm:flex items-center gap-1.5 rounded-lg border border-border bg-surface px-3 py-1.5 text-sm text-sidebar-text hover:bg-surface-elev">
          <span className="h-2 w-2 rounded-full bg-success" />
          <span>prod-east</span>
          <ChevronDown className="h-3 w-3 text-sidebar-text-muted" />
        </button>

        {/* Theme toggle */}
        <button
          type="button"
          onClick={() => setTheme(theme === "dark" ? "light" : "dark")}
          className="relative rounded-lg p-2 text-sidebar-text-muted hover:bg-surface-elev dark:text-sidebar-text dark:hover:bg-surface-elev"
          title={`Switch to ${theme === "dark" ? "light" : "dark"} mode`}
        >
          {theme === "dark" ? (
            <Sun className="h-4 w-4" />
          ) : (
            <Moon className="h-4 w-4" />
          )}
        </button>

        {/* Actions */}
        <button className="relative rounded-lg p-2 text-sidebar-text-muted hover:bg-surface-elev dark:text-sidebar-text dark:hover:bg-surface-elev">
          <Bell className="h-4 w-4" />
          <span className="absolute right-1 top-1 h-1.5 w-1.5 rounded-full bg-danger" />
        </button>
        <button className="hidden sm:block rounded-lg p-2 text-sidebar-text-muted hover:bg-surface-elev dark:text-sidebar-text dark:hover:bg-surface-elev">
          <HelpCircle className="h-4 w-4" />
        </button>

        {/* User */}
        <button className="flex items-center gap-2 rounded-lg border border-border bg-surface px-2.5 py-1.5 text-sm hover:bg-surface-elev">
          <div className="flex h-6 w-6 items-center justify-center rounded-full bg-primary text-[10px] font-bold text-white">AD</div>
          <span className="hidden sm:block text-sidebar-text">admin</span>
          <ChevronDown className="h-3 w-3 text-sidebar-text-muted" />
        </button>
      </div>
    </header>
  );
}
