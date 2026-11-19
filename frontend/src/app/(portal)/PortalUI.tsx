"use client";

import Link from "next/link";
import { useTheme } from "@/lib/sidebar-context";
import { Sun, Moon } from "lucide-react";
import { cn } from "@/lib/utils";

export function PortalUI({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const { theme, setTheme } = useTheme();

  return (
    <>
      <header className="border-b border-border bg-surface sticky top-0 z-20">
        <div className="max-w-7xl mx-auto px-6 py-4 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <Link
            href="/portal/downloads"
            className="flex items-center gap-3 text-primary hover:text-primary-hover"
          >
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary text-white">
              <span className="text-sm font-bold">Y</span>
            </div>
            <div>
              <div className="text-base font-semibold tracking-tight text-text">ItyantraVE Portal</div>
              <div className="text-[10px] text-sidebar-text-muted">ITYantra · Hypervisor Downloads</div>
            </div>
          </Link>
          <nav className="flex items-center gap-6 text-sm font-medium">
            <Link
              href="/portal/downloads"
              className="text-primary font-semibold"
            >
              Downloads
            </Link>
            <a
              href="https://github.com/Kilo-Org/kilocode/issues"
              target="_blank"
              rel="noopener noreferrer"
              className="text-sidebar-text-muted hover:text-primary"
            >
              Support
            </a>
            <Link
              href="/"
              className="inline-flex items-center gap-1.5 rounded-lg border border-border-strong bg-surface px-3 py-1.5 text-xs font-medium text-text hover:bg-surface-elev transition"
            >
              Management Console →
            </Link>
          </nav>

          {/* Theme toggle */}
          <button
            type="button"
            onClick={() => setTheme(theme === "dark" ? "light" : "dark")}
            className="rounded-lg p-2 text-sidebar-text-muted hover:bg-surface-elev dark:text-sidebar-text dark:hover:bg-surface-elev"
            title={`Switch to ${theme === "dark" ? "light" : "dark"} mode`}
          >
            {theme === "dark" ? (
              <Sun className="h-4 w-4" />
            ) : (
              <Moon className="h-4 w-4" />
            )}
          </button>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-6 py-10">
        {children}
      </main>

      <footer className="border-t border-border bg-surface mt-auto py-8">
        <div className="max-w-7xl mx-auto px-6 flex flex-col md:flex-row justify-between items-center gap-4 text-xs text-sidebar-text-muted">
          <div>© {new Date().getFullYear()} ITYantra. All rights reserved.</div>
          <div className="flex items-center gap-4">
            <span className="text-sidebar-text">ItyantraVE</span>
            <span className="text-sidebar-text-muted">Own Hypervisor</span>
            <span className="text-sidebar-text-muted">Enterprise Virtualization</span>
          </div>
        </div>
      </footer>
    </>
  );
}
