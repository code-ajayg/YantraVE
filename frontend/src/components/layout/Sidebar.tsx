"use client";

import { useSidebar } from "@/lib/sidebar-context";
import { cn } from "@/lib/utils";
import {
  LayoutDashboard, Network, Server, HardDrive, Monitor,
  Users, ChevronLeft, ChevronRight, Layers, ArrowLeftRight,
  Package, Camera, AlertTriangle, ShieldCheck, Database,
  ClipboardList, Gauge, Shield, Code2, Settings, RefreshCw,
} from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import type { LucideIcon } from "lucide-react";

interface NavItem {
  name: string;
  href: string;
  icon: LucideIcon;
  badge?: number;
}

const navSections: { label: string; items: NavItem[] }[] = [
  {
    label: "Overview",
    items: [
      { name: "Dashboard", href: "/", icon: LayoutDashboard },
      { name: "Infrastructure Map", href: "/infrastructure-map", icon: Network },
      { name: "Alerts & Events", href: "/alerts", icon: AlertTriangle, badge: 7 },
    ],
  },
  {
    label: "Virtualization",
    items: [
      { name: "Virtual Machines", href: "/vms", icon: Monitor },
      { name: "Templates & Images", href: "/templates", icon: Package },
      { name: "Snapshots", href: "/snapshots", icon: Camera },
      { name: "Migration", href: "/migration", icon: ArrowLeftRight },
    ],
  },
  {
    label: "Infrastructure",
    items: [
      { name: "Hosts & Nodes", href: "/nodes", icon: Server },
      { name: "Clusters", href: "/clusters", icon: Layers },
      { name: "Storage", href: "/storage", icon: HardDrive },
      { name: "Networking", href: "/networking", icon: Network },
    ],
  },
  {
    label: "Operations",
    items: [
      { name: "Lifecycle Management", href: "/lifecycle", icon: RefreshCw },
      { name: "High Availability", href: "/ha", icon: ShieldCheck },
      { name: "Backup & Recovery", href: "/backup", icon: Database },
      { name: "Tasks & Jobs", href: "/tasks", icon: ClipboardList },
      { name: "Monitoring", href: "/monitoring", icon: Gauge },
    ],
  },
  {
    label: "Administration",
    items: [
      { name: "Users & Roles", href: "/users", icon: Users },
      { name: "Security & Audit", href: "/security", icon: Shield },
      { name: "API Management", href: "/api", icon: Code2 },
      { name: "System Settings", href: "/settings", icon: Settings },
    ],
  },
];

export function Sidebar() {
  const { collapsed, toggle } = useSidebar();
  const pathname = usePathname();

  return (
    <aside className={cn(
      "flex h-screen flex-col bg-sidebar text-sidebar-text transition-all duration-200",
      collapsed ? "w-16" : "w-60"
    )}>
      {/* Logo */}
      <div className="flex h-14 items-center border-b border-border px-4">
        {collapsed ? (
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary text-white">
            <span className="text-sm font-bold">Y</span>
          </div>
        ) : (
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary text-white">
              <span className="text-sm font-bold">Y</span>
            </div>
            <div>
              <div className="text-sm font-semibold text-text">ItyantraVE</div>
              <div className="text-[10px] text-sidebar-text-muted">by ITYantra</div>
            </div>
          </div>
        )}
      </div>

      {/* Nav */}
      <nav className={cn(
        "flex-1 overflow-y-auto py-3 flex-col",
        "scrollbar-thin scrollbar-track-slate-900/40 scrollbar-thumb-slate-600/60 scrollbar-thumb-hover-slate-500"
      )}>
        {navSections.map((section) => (
          <div key={section.label} className="flex flex-col">
            {!collapsed && (
              <div className="px-4 py-1.5 text-[10px] font-semibold uppercase tracking-wider text-sidebar-text-muted">
                {section.label}
              </div>
            )}
            {collapsed && <div className="mx-3 my-1 h-px bg-border" />}
            <div className="flex flex-col space-y-0.5">
              {section.items.map((item) => {
                const active = pathname === item.href;
                const Icon = item.icon;
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    className={cn(
                      "flex items-center gap-3 px-4 py-2.5 text-sm transition-colors",
                      active ? "bg-primary-soft text-primary border-r-2 border-primary" : "text-sidebar-text-muted hover:bg-sidebar-hover hover:text-sidebar-text",
                      collapsed && "justify-center px-0"
                    )}
                    title={collapsed ? item.name : undefined}
                  >
                    <Icon className="h-4 w-4 shrink-0" />
                    {!collapsed && (
                      <>
                        <span className="flex-1 min-w-0">{item.name}</span>
                        {item.badge && (
                          <span className="shrink-0 rounded-full bg-red-500/20 px-1.5 py-0.5 text-[10px] font-medium text-red-300">{item.badge}</span>
                        )}
                      </>
                    )}
                  </Link>
                );
              })}
            </div>
            {!collapsed && <div className="mx-4 my-1 h-px bg-border" />}
          </div>
        ))}
        {/* Fill remaining space so the last section sits near the bottom when short */}
        <div className="flex-1" />
      </nav>

      {/* Footer toggle */}
      <div className="border-t border-border p-2">
        <button
          onClick={toggle}
          className="flex w-full items-center justify-center gap-2 rounded-lg py-2 text-sidebar-text-muted hover:bg-sidebar-hover hover:text-sidebar-text"
        >
          {collapsed ? <ChevronRight className="h-4 w-4" /> : <><ChevronLeft className="h-4 w-4" /><span className="text-xs">Collapse</span></>}
        </button>
      </div>
    </aside>
  );
}