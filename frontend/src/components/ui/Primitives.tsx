"use client";

import { cn } from "@/lib/utils";
import { X } from "lucide-react";

export function Card({
  title, subtitle, actions, children, className, bodyClassName,
}: {
  title?: string;
  subtitle?: string;
  actions?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
  bodyClassName?: string;
}) {
  return (
    <section className={cn("rounded-lg border border-border bg-surface shadow-sm", className)}>
      {(title || actions) && (
        <header className="flex items-center justify-between gap-3 border-b border-border px-4 py-3">
          <div>
            {title && <h3 className="text-sm font-semibold text-text">{title}</h3>}
            {subtitle && <p className="mt-0.5 text-xs text-text-subtle">{subtitle}</p>}
          </div>
          {actions && <div className="flex shrink-0 items-center gap-2">{actions}</div>}
        </header>
      )}
      <div className={cn("p-4", bodyClassName)}>{children}</div>
    </section>
  );
}

export function FilterChip({
  active, onClick, children, count,
}: {
  active?: boolean;
  onClick?: () => void;
  children: React.ReactNode;
  count?: number;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium transition-colors",
        active
          ? "border-primary bg-primary text-white"
          : "border-border bg-surface text-text-muted hover:bg-surface-elev dark:hover:bg-surface-elev"
      )}
    >
      {children}
      {typeof count === "number" && (
        <span className={cn(
          "rounded-full px-1.5 text-[10px] font-semibold",
          active ? "bg-white/20 text-white" : "bg-surface-elev text-text-muted"
        )}>
          {count}
        </span>
      )}
    </button>
  );
}

export function Toggle({
  checked, onChange, label, description, disabled,
}: {
  checked: boolean;
  onChange: (value: boolean) => void;
  label?: string;
  description?: string;
  disabled?: boolean;
}) {
  return (
    <div className="flex items-start justify-between gap-4">
      {(label || description) && (
        <div className="min-w-0">
          {label && <div className="text-sm font-medium text-text">{label}</div>}
          {description && <div className="mt-0.5 text-xs text-text-muted">{description}</div>}
        </div>
      )}
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        aria-label={label}
        disabled={disabled}
        onClick={() => onChange(!checked)}
        className={cn(
          "relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors",
          checked ? "bg-primary" : "bg-surface-elev",
          disabled && "cursor-not-allowed opacity-50"
        )}
      >
        <span className={cn(
          "inline-block h-4 w-4 transform rounded-full bg-surface shadow transition-transform",
          checked ? "translate-x-[18px]" : "translate-x-[2px]"
        )} />
      </button>
    </div>
  );
}

export function ProgressBar({
  value, color = "blue", className,
}: {
  value: number;
  color?: "blue" | "green" | "amber" | "red" | "slate";
  className?: string;
}) {
  const colorMap = {
    blue: "bg-primary",
    green: "bg-success",
    amber: "bg-warning",
    red: "bg-danger",
    slate: "bg-text-subtle",
  };
  return (
    <div className={cn("h-1.5 w-full overflow-hidden rounded-full bg-surface-elev", className)}>
      <div
        className={cn("h-full rounded-full transition-all", colorMap[color])}
        style={{ width: `${Math.max(0, Math.min(100, value))}%` }}
      />
    </div>
  );
}

export function Field({
  label, hint, children, className,
}: {
  label: string;
  hint?: string;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <label className={cn("block", className)}>
      <span className="mb-1 block text-xs font-medium text-text-muted">{label}</span>
      {children}
      {hint && <span className="mt-1 block text-xs text-text-subtle">{hint}</span>}
    </label>
  );
}

export const inputClass =
  "w-full rounded-lg border border-border bg-surface px-3 py-2 text-sm text-text outline-none transition placeholder:text-text-subtle focus:border-primary focus:ring-2 focus:ring-primary/20";

export const selectClass = cn(inputClass, "appearance-none pr-8");

export function SoftBadge({
  children, tone = "slate", className,
}: {
  children: React.ReactNode;
  tone?: "slate" | "blue" | "green" | "amber" | "red" | "purple" | "cyan";
  className?: string;
}) {
  const tones = {
    slate: "bg-surface-elev text-text-muted border-border",
    blue: "bg-primary-soft text-primary border-primary",
    green: "bg-success-soft text-success border-success",
    amber: "bg-warning-soft text-warning border-warning",
    red: "bg-danger-soft text-danger border-danger",
    purple: "bg-purple-50 text-purple-700 border-purple-200 dark:bg-purple-900/20 dark:text-purple-400 dark:border-purple-500",
    cyan: "bg-cyan-50 text-cyan-700 border-cyan-200 dark:bg-cyan-900/20 dark:text-cyan-400 dark:border-cyan-500",
  };
  return (
    <span className={cn(
      "inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-xs font-medium",
      tones[tone],
      className
    )}>
      {children}
    </span>
  );
}

export function Modal({
  open, title, description, children, footer, onClose, width = "max-w-lg",
}: {
  open: boolean;
  title: string;
  description?: string;
  children: React.ReactNode;
  footer?: React.ReactNode;
  onClose: () => void;
  width?: string;
}) {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 backdrop-blur-sm">
      <div className={cn("w-full rounded-xl bg-surface shadow-xl border border-border", width)}>
        <div className="flex items-start justify-between border-b border-border px-5 py-4">
          <div>
            <h3 className="text-base font-semibold text-text">{title}</h3>
            {description && <p className="mt-0.5 text-xs text-text-muted">{description}</p>}
          </div>
          <button onClick={onClose} className="text-text-subtle hover:text-text" aria-label="Close">
            <X className="h-4 w-4" />
          </button>
        </div>
        <div className="px-5 py-4">{children}</div>
        {footer && <div className="flex justify-end gap-2 border-t border-border bg-surface-elev px-5 py-3">{footer}</div>}
      </div>
    </div>
  );
}

export function Toolbar({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <div className={cn("flex flex-wrap items-center gap-2", className)}>
      {children}
    </div>
  );
}

export function SearchInput({
  value, onChange, placeholder = "Search…",
}: {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
}) {
  return (
    <div className="relative">
      <svg
        className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-text-subtle"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
      >
        <circle cx="11" cy="11" r="7" />
        <path d="m20 20-3.5-3.5" />
      </svg>
      <input
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className={cn(inputClass, "w-56 pl-8")}
      />
    </div>
  );
}
