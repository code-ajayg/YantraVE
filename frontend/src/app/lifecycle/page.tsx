"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { AppShell } from "@/components/layout/AppShell";
import { PageHeader } from "@/components/ui/PageHeader";
import { MetricCard } from "@/components/ui/MetricCard";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { ConfirmationDialog } from "@/components/ui/ConfirmationDialog";
import { EmptyState, LoadingState, ErrorState } from "@/components/ui/States";
import { api } from "@/lib/api";
import type { VM, VMState } from "@/lib/types";
import { cn } from "@/lib/utils";
import {
  Activity, ChevronDown, Play, Square, RotateCcw, Pause, RefreshCw, Search,
  Server, Trash2, X, Clock, Monitor, Users, AlertTriangle,
} from "lucide-react";

type VMAction = "start" | "stop" | "reboot" | "pause" | "resume" | "delete";

const STATE_LABELS: Record<VMState, string> = {
  running: "Running",
  stopped: "Stopped",
  paused: "Paused",
  creating: "Creating",
  error: "Error",
  "definition-only": "Definition Only",
};

const STATE_TRANSITIONS: Record<VMState, VMAction[]> = {
  running: ["stop", "reboot", "pause", "delete"],
  stopped: ["start", "delete"],
  paused: ["resume", "stop", "delete"],
  creating: ["delete"],
  error: ["stop", "delete"],
  "definition-only": ["start", "delete"],
};

const STATE_ACTION_LABELS: Record<VMAction, { label: string; icon: React.ComponentType<{ className?: string }>; tone: "default" | "primary" | "danger" }> = {
  start: { label: "Start", icon: Play, tone: "primary" },
  stop: { label: "Stop", icon: Square, tone: "default" },
  reboot: { label: "Reboot", icon: RotateCcw, tone: "default" },
  pause: { label: "Pause", icon: Pause, tone: "default" },
  resume: { label: "Resume", icon: Play, tone: "primary" },
  delete: { label: "Delete", icon: Trash2, tone: "danger" },
};

const STATE_AFTER: Record<Exclude<VMAction, "delete">, VMState> = {
  start: "running",
  stop: "stopped",
  reboot: "running",
  pause: "paused",
  resume: "running",
};

const inputClass =
  "w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-800 shadow-sm outline-none transition placeholder:text-slate-400 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20";

function formatRelative(iso: string) {
  const then = new Date(iso).getTime();
  if (Number.isNaN(then)) return "—";
  const mins = Math.round((Date.now() - then) / 60000);
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.round(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.round(hours / 24);
  if (days < 30) return `${days}d ago`;
  return new Date(iso).toLocaleDateString();
}

function formatMemory(mib: number) {
  if (!Number.isFinite(mib) || mib <= 0) return "—";
  return mib >= 1024 ? `${(mib / 1024).toFixed(mib % 1024 === 0 ? 0 : 1)} GiB` : `${mib} MiB`;
}

export default function LifecyclePage() {
  return (
    <AppShell>
      <LifecycleContent />
    </AppShell>
  );
}

function LifecycleContent() {
  const [vms, setVms] = useState<VM[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [stateFilter, setStateFilter] = useState<"all" | VMState>("all");
  const [hostFilter, setHostFilter] = useState<string>("all");
  const [clusterFilter, setClusterFilter] = useState<string>("all");

  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [confirm, setConfirm] = useState<{ vms: VM[]; action: VMAction } | null>(null);

  const fetchVMs = useCallback(async () => {
    const res = await api.getVMs();
    return res.data;
  }, []);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setVms(await fetchVMs());
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to load virtual machines");
    } finally {
      setLoading(false);
    }
  }, [fetchVMs]);

  useEffect(() => {
    let active = true;
    fetchVMs()
      .then((data) => {
        if (!active) return;
        setVms(data);
      })
      .catch((e: unknown) => {
        if (active) setError(e instanceof Error ? e.message : "Failed to load virtual machines");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => { active = false; };
  }, [fetchVMs]);

  const hosts = useMemo(() => Array.from(new Set(vms.map((v) => v.host))).sort(), [vms]);
  const clusters = useMemo(() => Array.from(new Set(vms.map((v) => v.cluster))).sort(), [vms]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return vms.filter((vm) => {
      const matchesQuery =
        !q ||
        [vm.name, vm.host, vm.cluster, vm.ipAddress ?? "", vm.os, vm.id]
          .join(" ")
          .toLowerCase()
          .includes(q);
      const matchesState = stateFilter === "all" || vm.state === stateFilter;
      const matchesHost = hostFilter === "all" || vm.host === hostFilter;
      const matchesCluster = clusterFilter === "all" || vm.cluster === clusterFilter;
      return matchesQuery && matchesState && matchesHost && matchesCluster;
    });
  }, [vms, search, stateFilter, hostFilter, clusterFilter]);

  const counts = useMemo(() => {
    const c: Record<VMState, number> = { running: 0, stopped: 0, paused: 0, creating: 0, error: 0, "definition-only": 0 };
    for (const vm of vms) c[vm.state] = (c[vm.state] ?? 0) + 1;
    return c;
  }, [vms]);

  const isSelected = (id: string) => selected.has(id);
  const toggleSelect = (id: string) => {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };
  const selectedVMs = useMemo(() => vms.filter((v) => selected.has(v.id)), [vms, selected]);

  const canPerform = (action: VMAction) => {
    if (selectedVMs.length === 0) return false;
    return selectedVMs.every((vm) => STATE_TRANSITIONS[vm.state].includes(action));
  };

  const runBulkAction = useCallback(async (action: VMAction) => {
    if (selectedVMs.length === 0) return;
    setBusyAction(`bulk:${action}`);
    setActionError(null);
    try {
      for (const vm of selectedVMs) {
        await api.vmAction(vm.id, action);
      }
      if (action === "delete") {
        setVms((prev) => prev.filter((vm) => !selected.has(vm.id)));
      } else {
        setVms((prev) =>
          prev.map((vm) => {
            if (!selected.has(vm.id)) return vm;
            return { ...vm, state: STATE_AFTER[action] };
          })
        );
      }
      setSelected(new Set());
      setConfirm(null);
    } catch (e) {
      setActionError(e instanceof Error ? e.message : `Failed to ${action} on selected VMs`);
    } finally {
      setBusyAction(null);
    }
  }, [selectedVMs, selected]);

  const runSingleAction = useCallback(async (vm: VM, action: VMAction) => {
    setBusyAction(`${vm.id}:${action}`);
    setActionError(null);
    try {
      await api.vmAction(vm.id, action);
      if (action === "delete") {
        setVms((prev) => prev.filter((v) => v.id !== vm.id));
      } else {
        setVms((prev) =>
          prev.map((v) => (v.id === vm.id ? { ...v, state: STATE_AFTER[action] } : v))
        );
      }
    } catch (e) {
      setActionError(e instanceof Error ? e.message : `Failed to ${action} ${vm.name}`);
    } finally {
      setBusyAction(null);
    }
  }, []);

  const hasFilters = search.trim().length > 0 || stateFilter !== "all" || hostFilter !== "all" || clusterFilter !== "all";

  const confirmTitle = confirm
    ? `${STATE_ACTION_LABELS[confirm.action].label} ${confirm.vms.length} VM${confirm.vms.length > 1 ? "s" : ""}`
    : "";

  return (
    <div>
      <PageHeader
        title="Lifecycle Management"
        subtitle="Bulk VM power operations, state transitions and lifecycle history"
        actions={
          <>
            <button
              type="button"
              onClick={() => void load()}
              disabled={loading}
              className="inline-flex items-center gap-1.5 rounded-lg border bg-white px-3 py-2 text-sm font-medium text-slate-600 shadow-sm transition hover:bg-slate-50 disabled:opacity-50"
            >
              <RefreshCw className={cn("h-4 w-4", loading && "animate-spin")} />
              Refresh
            </button>
          </>
        }
      />

      <div className="mb-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-6">
        <MetricCard label="Total" value={vms.length} sub="VMs in fleet" icon={<Server className="h-4 w-4" />} />
        <MetricCard label="Running" value={counts.running} sub="Powered on" icon={<Activity className="h-4 w-4" />} />
        <MetricCard label="Stopped" value={counts.stopped} sub="Powered off" icon={<Square className="h-4 w-4" />} />
        <MetricCard label="Paused" value={counts.paused} sub="Suspended" icon={<Pause className="h-4 w-4" />} />
        <MetricCard label="Creating" value={counts.creating} sub="Provisioning" icon={<Clock className="h-4 w-4" />} />
        <MetricCard label="Error" value={counts.error} sub="Requires attention" icon={<AlertTriangle className="h-4 w-4" />} />
      </div>

      {error ? (
        <div className="rounded-lg border bg-white shadow-sm">
          <ErrorState message={error} retry={load} />
        </div>
      ) : loading ? (
        <div className="rounded-lg border bg-white shadow-sm">
          <LoadingState text="Loading lifecycle state..." />
        </div>
      ) : (
        <>
          <div className="mb-3 flex flex-col gap-3 rounded-lg border bg-white p-3 shadow-sm sm:flex-row sm:items-center">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search by name, host, cluster, IP or OS..."
                className={cn(inputClass, "pl-9")}
              />
              {search && (
                <button
                  type="button"
                  onClick={() => setSearch("")}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded p-0.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
                  aria-label="Clear search"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>

            <div className="relative w-full sm:w-48">
              <select
                value={stateFilter}
                onChange={(e) => setStateFilter(e.target.value as "all" | VMState)}
                className={cn(inputClass, "appearance-none pr-8")}
              >
                <option value="all">All states</option>
                {Object.entries(STATE_LABELS).map(([value, label]) => (
                  <option key={value} value={value as VMState}>{label}</option>
                ))}
              </select>
              <ChevronDown className="pointer-events-none absolute right-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            </div>

            <div className="relative w-full sm:w-48">
              <select value={hostFilter} onChange={(e) => setHostFilter(e.target.value)} className={cn(inputClass, "appearance-none pr-8")}>
                <option value="all">All hosts</option>
                {hosts.map((host) => (<option key={host} value={host}>{host}</option>))}
              </select>
              <ChevronDown className="pointer-events-none absolute right-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            </div>

            <div className="relative w-full sm:w-48">
              <select value={clusterFilter} onChange={(e) => setClusterFilter(e.target.value)} className={cn(inputClass, "appearance-none pr-8")}>
                <option value="all">All clusters</option>
                {clusters.map((cluster) => (<option key={cluster} value={cluster}>{cluster}</option>))}
              </select>
              <ChevronDown className="pointer-events-none absolute right-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            </div>

            {hasFilters && (
              <button
                type="button"
                onClick={() => {
                  setSearch("");
                  setStateFilter("all");
                  setHostFilter("all");
                  setClusterFilter("all");
                  setSelected(new Set());
                }}
                className="inline-flex items-center justify-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-medium text-slate-500 transition hover:bg-slate-50"
              >
                <X className="h-3.5 w-3.5" />
                Clear filters
              </button>
            )}

            <span className="shrink-0 text-xs text-slate-400 sm:ml-auto">
              {selected.size > 0 ? `${selected.size} selected · ` : ""}{filtered.length} of {vms.length} VMs
            </span>
          </div>

          {/* Bulk action toolbar */}
          {selected.size > 0 && (
            <div className="mb-4 rounded-lg border bg-blue-50/50 bg-gradient-to-r from-blue-50/60 to-slate-50/40 p-3 shadow-sm">
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <Users className="h-4 w-4 text-blue-600" />
                  <span className="font-medium text-slate-800">{selected.size} VM selected</span>
                  <span className="text-xs text-slate-500">· {selectedVMs.map((v) => v.name).join(", ")}</span>
                </div>
                <div className="flex gap-1.5">
                  {[
                    { action: "start" as VMAction, label: "Start" },
                    { action: "stop" as VMAction, label: "Stop" },
                    { action: "reboot" as VMAction, label: "Reboot" },
                    { action: "delete" as VMAction, label: "Delete" },
                  ].map(({ action, label }) => {
                    const info = STATE_ACTION_LABELS[action];
                    return (
                      <button
                        key={action}
                        type="button"
                        disabled={!canPerform(action) || busyAction?.startsWith("bulk:")}
                        onClick={() => setConfirm({ vms: selectedVMs, action })}
                        className={cn(
                          "inline-flex items-center gap-1.5 rounded-lg border bg-white px-3 py-2 text-xs font-medium shadow-sm transition disabled:cursor-not-allowed disabled:opacity-40",
                          info.tone === "primary"
                            ? "border-blue-600 bg-white text-blue-600 hover:bg-blue-700 disabled:border-slate-200 disabled:text-slate-400 disabled:bg-white disabled:hover:bg-white"
                            : info.tone === "danger"
                              ? "border-red-200 bg-white text-red-600 hover:bg-red-50 disabled:border-slate-200 disabled:text-slate-400 disabled:bg-white disabled:hover:bg-white"
                              : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50 disabled:border-slate-200 disabled:text-slate-400 disabled:bg-white disabled:hover:bg-white"
                        )}
                      >
                        <info.icon className="h-3.5 w-3.5" /> {label}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {actionError && (
            <div className="mb-3 flex items-start justify-between gap-3 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
              <span>{actionError}</span>
              <button type="button" onClick={() => setActionError(null)} className="rounded p-0.5 hover:bg-red-100" aria-label="Dismiss error">
                <X className="h-4 w-4" />
              </button>
            </div>
          )}

          {vms.length === 0 ? (
            <div className="rounded-lg border bg-white shadow-sm">
              <EmptyState
                icon={Server}
                title="No virtual machines yet"
                description="Create your first virtual machine to get started."
              />
            </div>
          ) : filtered.length === 0 ? (
            <div className="rounded-lg border bg-white shadow-sm">
              <EmptyState
                icon={Search}
                title="No matching virtual machines"
                description="Try adjusting your search or filters."
                action={
                  <button
                    type="button"
                    onClick={() => {
                      setSearch("");
                      setStateFilter("all");
                      setHostFilter("all");
                      setClusterFilter("all");
                      setSelected(new Set());
                    }}
                    className="rounded-lg border px-3.5 py-2 text-sm font-medium text-slate-600 hover:bg-slate-50"
                  >
                    Clear filters
                  </button>
                }
              />
            </div>
          ) : (
            <div className="rounded-lg border bg-white shadow-sm overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b bg-slate-50/60 text-xs text-slate-500 uppercase">
                      <th className="px-4 py-3 text-center w-8" />
                      <th className="px-4 py-3">Name</th>
                      <th className="px-4 py-3 text-center">State</th>
                      <th className="px-4 py-3">Host</th>
                      <th className="px-4 py-3">Cluster</th>
                      <th className="px-4 py-3 text-center">Resources</th>
                      <th className="px-4 py-3">Last Activity</th>
                      <th className="px-4 py-3 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filtered.map((vm) => {
                      const busy = busyAction?.startsWith(`${vm.id}:`) ?? false;
                      const rowBusy = busyAction?.startsWith("bulk:") ?? false;
                      const allowed = STATE_TRANSITIONS[vm.state];
                      return (
                        <tr
                          key={vm.id}
                          className={cn(
                            "group hover:bg-slate-50 transition-colors",
                            isSelected(vm.id) && "bg-blue-50",
                            busy || rowBusy ? "opacity-50" : ""
                          )}
                        >
                          <td className="px-4 py-3 text-center">
                            <input
                              type="checkbox"
                              checked={isSelected(vm.id)}
                              onChange={() => toggleSelect(vm.id)}
                              className="rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                            />
                          </td>
                          <td className="px-4 py-3">
                            <div className="flex items-center gap-2.5">
                              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-blue-50 text-blue-600">
                                <Monitor className="h-3.5 w-3.5" />
                              </span>
                              <div className="min-w-0">
                                <Link
                                  href={`/vms/${vm.id}`}
                                  className="block truncate font-medium text-slate-900 hover:text-blue-600"
                                >
                                  {vm.name}
                                </Link>
                                <span className="block truncate font-mono text-[11px] text-slate-400">{vm.id}</span>
                              </div>
                            </div>
                          </td>
                          <td className="px-4 py-3 text-center">
                            <StatusBadge status={vm.state} size="sm" />
                          </td>
                          <td className="px-4 py-3">
                            <span className="inline-flex items-center gap-1.5 text-slate-600">
                              <Server className="h-3.5 w-3.5 text-slate-400" />
                              {vm.host}
                            </span>
                          </td>
                          <td className="px-4 py-3">
                            <span className="rounded-md bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-600">
                              {vm.cluster}
                            </span>
                          </td>
                          <td className="px-4 py-3 text-center">
                            <div className="flex items-center justify-center gap-2 text-xs text-slate-600">
                              <span>{vm.vcpus} vCPU</span>
                              <span className="text-slate-400">·</span>
                              <span>{formatMemory(vm.memoryMiB)}</span>
                              <span className="text-slate-400">·</span>
                              <span>{vm.storageGiB} GiB</span>
                            </div>
                          </td>
                          <td className="px-4 py-3">
                            <time dateTime={vm.lastActivity} suppressHydrationWarning className="whitespace-nowrap text-xs text-slate-500">
                              {formatRelative(vm.lastActivity)}
                            </time>
                          </td>
                          <td className="px-4 py-3 text-right">
                            <div className="flex items-center justify-end gap-0.5">
                              {allowed.map((action) => {
                                const info = STATE_ACTION_LABELS[action];
                                return (
                                  <button
                                    key={action}
                                    type="button"
                                    disabled={busy}
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      void runSingleAction(vm, action);
                                    }}
                                    className={cn(
                                      "rounded-md border border-transparent p-1.5 text-slate-400 transition",
                                      "hover:border-slate-200 hover:bg-white hover:text-slate-700",
                                      "disabled:cursor-not-allowed disabled:opacity-30 disabled:hover:border-transparent disabled:hover:bg-transparent",
                                      info.tone === "danger" && "hover:border-red-200 hover:bg-red-50 hover:text-red-600",
                                      info.tone === "primary" && "hover:border-blue-200 hover:bg-blue-50 hover:text-blue-600"
                                    )}
                                    title={info.label}
                                    aria-label={info.label}
                                  >
                                    <info.icon className="h-3.5 w-3.5" />
                                  </button>
                                );
                              })}
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          <ConfirmationDialog
            open={confirm !== null}
            title={confirmTitle}
            message={
              confirm
                ? `${STATE_ACTION_LABELS[confirm.action].label} ${confirm.vms.length} virtual machine${confirm.vms.length > 1 ? "s" : ""}?`
                : ""
            }
            confirmLabel={confirm ? STATE_ACTION_LABELS[confirm.action].label : "Confirm"}
            variant={confirm ? (confirm.action === "delete" ? "danger" : "default") : "default"}
            onCancel={() => setConfirm(null)}
            onConfirm={() => {
              if (!confirm) return;
              if (confirm.action === "delete") {
                void runBulkAction("delete");
              } else {
                void runBulkAction(confirm.action);
              }
            }}
          />
        </>
      )}
    </div>
  );
}
