"use client";

import { cn } from "@/lib/utils";
import { CheckCircle2, AlertTriangle, XCircle, Clock, HelpCircle, MinusCircle } from "lucide-react";
import type { VMState, NodeState, ClusterState, StorageState, TaskState, AlertSeverity } from "@/lib/types";

type StatusValue = VMState | NodeState | ClusterState | StorageState | TaskState | AlertSeverity |
  "ok" | "warning" | "critical" | "unknown" | "up" | "down" |
  "ready" | "syncing" | "deleting" | "pending" | "armed" | "standby" | "disabled" |
  "scheduled" | "success" | "failure";

const config: Record<string, { label: string; classes: string; icon?: React.ComponentType<{ className?: string }> }> = {
  running: { label: "Running", classes: "bg-green-50 text-green-700 border-green-200 dark:bg-green-900/20 dark:text-green-400 dark:border-green-500", icon: CheckCircle2 },
  online: { label: "Online", classes: "bg-green-50 text-green-700 border-green-200 dark:bg-green-900/20 dark:text-green-400 dark:border-green-500", icon: CheckCircle2 },
  healthy: { label: "Healthy", classes: "bg-green-50 text-green-700 border-green-200 dark:bg-green-900/20 dark:text-green-400 dark:border-green-500", icon: CheckCircle2 },
  ok: { label: "OK", classes: "bg-green-50 text-green-700 border-green-200 dark:bg-green-900/20 dark:text-green-400 dark:border-green-500", icon: CheckCircle2 },
  up: { label: "Up", classes: "bg-green-50 text-green-700 border-green-200 dark:bg-green-900/20 dark:text-green-400 dark:border-green-500", icon: CheckCircle2 },
  completed: { label: "Completed", classes: "bg-green-50 text-green-700 border-green-200 dark:bg-green-900/20 dark:text-green-400 dark:border-green-500", icon: CheckCircle2 },
  stopped: { label: "Stopped", classes: "bg-slate-50 text-slate-600 border-slate-200 dark:bg-slate-900/30 dark:text-slate-400 dark:border-slate-700", icon: MinusCircle },
  offline: { label: "Offline", classes: "bg-slate-50 text-slate-600 border-slate-200 dark:bg-slate-900/30 dark:text-slate-400 dark:border-slate-700", icon: MinusCircle },
  down: { label: "Down", classes: "bg-slate-50 text-slate-600 border-slate-200 dark:bg-slate-900/30 dark:text-slate-400 dark:border-slate-700", icon: MinusCircle },
  "definition-only": { label: "Definition Only", classes: "bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-900/20 dark:text-amber-400 dark:border-amber-500", icon: HelpCircle },
  paused: { label: "Paused", classes: "bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-900/20 dark:text-amber-400 dark:border-amber-500", icon: Clock },
  warning: { label: "Warning", classes: "bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-900/20 dark:text-amber-400 dark:border-amber-500", icon: AlertTriangle },
  degraded: { label: "Degraded", classes: "bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-900/20 dark:text-amber-400 dark:border-amber-500", icon: AlertTriangle },
  maintenance: { label: "Maintenance", classes: "bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-900/20 dark:text-amber-400 dark:border-amber-500", icon: Clock },
  queued: { label: "Queued", classes: "bg-slate-50 text-slate-600 border-slate-200 dark:bg-slate-900/30 dark:text-slate-400 dark:border-slate-700", icon: Clock },
  cancelled: { label: "Cancelled", classes: "bg-slate-50 text-slate-600 border-slate-200 dark:bg-slate-900/30 dark:text-slate-400 dark:border-slate-700", icon: MinusCircle },
  creating: { label: "Creating", classes: "bg-blue-50 text-blue-700 border-blue-200 dark:bg-blue-900/20 dark:text-blue-400 dark:border-blue-500", icon: Clock },
  running_task: { label: "Running", classes: "bg-blue-50 text-blue-700 border-blue-200 dark:bg-blue-900/20 dark:text-blue-400 dark:border-blue-500", icon: Clock },
  critical: { label: "Critical", classes: "bg-red-50 text-red-700 border-red-200 dark:bg-red-900/20 dark:text-red-400 dark:border-red-500", icon: XCircle },
  error: { label: "Error", classes: "bg-red-50 text-red-700 border-red-200 dark:bg-red-900/20 dark:text-red-400 dark:border-red-500", icon: XCircle },
  failed: { label: "Failed", classes: "bg-red-50 text-red-700 border-red-200 dark:bg-red-900/20 dark:text-red-400 dark:border-red-500", icon: XCircle },
  info: { label: "Info", classes: "bg-blue-50 text-blue-700 border-blue-200 dark:bg-blue-900/20 dark:text-blue-400 dark:border-blue-500", icon: HelpCircle },
  ready: { label: "Ready", classes: "bg-green-50 text-green-700 border-green-200 dark:bg-green-900/20 dark:text-green-400 dark:border-green-500", icon: CheckCircle2 },
  syncing: { label: "Syncing", classes: "bg-blue-50 text-blue-700 border-blue-200 dark:bg-blue-900/20 dark:text-blue-400 dark:border-blue-500", icon: Clock },
  deleting: { label: "Deleting", classes: "bg-red-50 text-red-700 border-red-200 dark:bg-red-900/20 dark:text-red-400 dark:border-red-500", icon: XCircle },
  pending: { label: "Pending", classes: "bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-900/20 dark:text-amber-400 dark:border-amber-500", icon: Clock },
  armed: { label: "Armed", classes: "bg-green-50 text-green-700 border-green-200 dark:bg-green-900/20 dark:text-green-400 dark:border-green-500", icon: CheckCircle2 },
  standby: { label: "Standby", classes: "bg-blue-50 text-blue-700 border-blue-200 dark:bg-blue-900/20 dark:text-blue-400 dark:border-blue-500", icon: Clock },
  disabled: { label: "Disabled", classes: "bg-slate-50 text-slate-600 border-slate-200 dark:bg-slate-900/30 dark:text-slate-400 dark:border-slate-700", icon: MinusCircle },
  scheduled: { label: "Scheduled", classes: "bg-blue-50 text-blue-700 border-blue-200 dark:bg-blue-900/20 dark:text-blue-400 dark:border-blue-500", icon: Clock },
  success: { label: "Success", classes: "bg-green-50 text-green-700 border-green-200 dark:bg-green-900/20 dark:text-green-400 dark:border-green-500", icon: CheckCircle2 },
  failure: { label: "Failure", classes: "bg-red-50 text-red-700 border-red-200 dark:bg-red-900/20 dark:text-red-400 dark:border-red-500", icon: XCircle },
  unknown: { label: "Unknown", classes: "bg-slate-50 text-slate-600 border-slate-200 dark:bg-slate-900/30 dark:text-slate-400 dark:border-slate-700", icon: HelpCircle },
};

export function StatusBadge({ status, size = "sm" }: { status: StatusValue; size?: "sm" | "md" }) {
  const c = config[status] || config.unknown;
  const Icon = c.icon;
  return (
    <span className={cn(
      "inline-flex items-center gap-1.5 rounded-full border font-medium",
      c.classes,
      size === "sm" ? "px-2 py-0.5 text-xs" : "px-2.5 py-1 text-sm"
    )}>
      {Icon && <Icon className="h-3 w-3" />}
      {c.label}
    </span>
  );
}
