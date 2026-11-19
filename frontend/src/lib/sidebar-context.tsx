"use client";

import { createContext, useContext, useState, useCallback, useEffect, type ReactNode } from "react";

interface SidebarContextType {
  collapsed: boolean;
  toggle: () => void;
}

const SidebarContext = createContext<SidebarContextType>({ collapsed: false, toggle: () => {} });

export function SidebarProvider({ children }: { children: ReactNode }) {
  const [collapsed, setCollapsed] = useState(false);
  const toggle = useCallback(() => setCollapsed(c => !c), []);
  return <SidebarContext.Provider value={{ collapsed, toggle }}>{children}</SidebarContext.Provider>;
}

export function useSidebar() { return useContext(SidebarContext); }

interface ThemeContextType {
  theme: "light" | "dark";
  setTheme: (theme: "light" | "dark") => void;
}

const ThemeContext = createContext<ThemeContextType>({ theme: "dark", setTheme: () => {} });

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [theme, setTheme] = useState<"light" | "dark">("dark");

  useEffect(() => {
    if (theme === "dark") {
      document.documentElement.classList.add("dark");
    } else {
      document.documentElement.classList.remove("dark");
    }
  }, [theme]);

  const setThemeVal = useCallback((t: "light" | "dark") => {
    setTheme(t);
    localStorage.setItem("ityantra-theme", t);
  }, []);

  useEffect(() => {
    const saved = localStorage.getItem("ityantra-theme") as "light" | "dark" | null;
    if (saved) {
      setTheme(saved);
    }
  }, []);

  return <ThemeContext.Provider value={{ theme, setTheme: setThemeVal }}>{children}</ThemeContext.Provider>;
}

export function useTheme() { return useContext(ThemeContext); }