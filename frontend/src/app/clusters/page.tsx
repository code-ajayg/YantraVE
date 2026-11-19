"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  Layers,
  Monitor,
  RefreshCw,
  Search,
  Server,
  ShieldAlert,
  ShieldCheck,
  Zap,
  ZapOff,
} from "lucide-react";
import { AppShell } from "@/components/layout/AppShell";
import { PageHeader } from "@/components/ui/PageHeader";
import { MetricCard } from "@/components/ui/MetricCard";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { ResourceBar } from "@/components/ui/ResourceBar";
import { EmptyState, ErrorState, LoadingState } from "@/components/ui/States";
import { api } from "@/lib/api";
import { mockClusters } from "@/lib/mock-data";
import type { Cluster } from "@/lib/types";
import { cn } from "@/lib/utils";

type StateFilter = "all" | Cluster["state"];

const stateFilters: { value: StateFilter; label: string }[] = [
  { value: "all", label: "All" },
  { value: "healthy", label: "Healthy" },
  { value: "degraded", label: "Degraded" },
  { value: "critical", label: "Critical" },
];

const healthStyles: Record<
  Cluster["state"],
  { card: string; accent: string; iconWrap: string }
> = {
  healthy: {
    card: "border-green-200",
    accent: "bg-green-500",
    iconWrap: "bg-green-50 text-green-600",
  },
  degraded: {
    card: "border-amber-200",
    accent: "bg-amber-500",
    iconWrap: "bg-amber-50 text-amber-600",
  },
  critical: {
    card: "border-red-200",
    accent: "bg-red-500",
    iconWrap: "bg-red-50 text-red-600",
  },
  unknown: {
    card: "border-slate-200",
    accent: "bg-slate-400",
    iconWrap: "bg-slate-100 text-slate-500",
  },
};

function utilColor(value: number): "green" | "amber" | "red" {
  if (value >= 85) return "red";
  if (value >= 65) return "amber";
  return "green";
}

function formatGiB(value: number): string {
  return value >= 1024 ? `${(value / 1024).toFixed(1)} TB` : `${value} GiB`;
}

function FilterChip({
  label,
  count,
  active,
  onClick,
}: {
  label: string;
  count: number;
  active: boolean;
  onClick: () => void;
}) {
  return (
    <button
      onClick={onClick}
      className={cn(
        "flex items-center gap-1.5 whitespace-nowrap rounded-md px-2.5 py-1 text-xs font-medium transition-colors",
        active ? "bg-slate-900 text-white" : "text-slate-500 hover:bg-slate-100 hover:text-slate-700"
      )}
    >
      {label}
      <span
        className={cn(
          "rounded-full px-1.5 text-[10px]",
          active ? "bg-white/20 text-white" : "bg-slate-100 text-slate-500"
        )}
      >
        {count}
      </span>
    </button>
  );
}

function ClusterCard({ cluster }: { cluster: Cluster }) {
  const style = healthStyles[cluster.state];
  const nodePct = cluster.nodes > 0 ? (cluster.nodesOnline / cluster.nodes) * 100 : 0;

  return (
    <div
      className={cn(
        "relative overflow-hidden rounded-lg border bg-white shadow-sm transition-shadow hover:shadow-md",
        style.card
      )}
    >
      <div className={cn("h-1 w-full", style.accent)} />
      <div className="p-5">
        <div className="flex items-start justify-between gap-3">
          <div className="flex min-w-0 items-center gap-3">
            <div className={cn("flex h-10 w-10 shrink-0 items-center justify-center rounded-lg", style.iconWrap)}>
              <Layers className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <h3 className="truncate text-sm font-semibold text-slate-900">{cluster.name}</h3>
              <p className="truncate text-xs text-slate-400">
                {cluster.id} · {cluster.cpuCores} cores · {formatGiB(cluster.memoryGiB)} RAM
              </p>
            </div>
          </div>
          <StatusBadge status={cluster.state} />
        </div>

        <div className="mt-4 grid grid-cols-2 gap-3">
          <div className="rounded-lg border border-slate-100 bg-slate-50/60 p-3">
            <div className="flex items-center gap-1.5 text-[11px] font-medium uppercase tracking-wider text-slate-400">
              <Server className="h-3 w-3" />
              Nodes
            </div>
            <div className="mt-1 flex items-baseline gap-1">
              <span className="text-xl font-semibold text-slate-900">{cluster.nodesOnline}</span>
              <span className="text-xs text-slate-400">/ {cluster.nodes} online</span>
            </div>
            <div className="mt-1.5 h-1 overflow-hidden rounded-full bg-slate-200/70">
              <div
                className={cn("h-full rounded-full", nodePct === 100 ? "bg-green-500" : nodePct > 0 ? "bg-amber-500" : "bg-red-500")}
                style={{ width: `${nodePct}%` }}
              />
            </div>
          </div>
          <div className="rounded-lg border border-slate-100 bg-slate-50/60 p-3">
            <div className="flex items-center gap-1.5 text-[11px] font-medium uppercase tracking-wider text-slate-400">
              <Monitor className="h-3 w-3" />
              Virtual Machines
            </div>
            <div className="mt-1 flex items-baseline gap-1">
              <span className="text-xl font-semibold text-slate-900">{cluster.vmsRunning}</span>
              <span className="text-xs text-slate-400">/ {cluster.vms} running</span>
            </div>
            <div className="mt-1.5 text-[11px] text-slate-400">{cluster.vms - cluster.vmsRunning} stopped</div>
          </div>
        </div>

        <div className="mt-4 space-y-3">
          <ResourceBar label="CPU" value={cluster.cpuUtilPct} color={utilColor(cluster.cpuUtilPct)} />
          <ResourceBar label="Memory" value={cluster.memUtilPct} color={utilColor(cluster.memUtilPct)} />
          <ResourceBar label="Storage" value={cluster.storageUtilPct} color={utilColor(cluster.storageUtilPct)} />
        </div>

        <div className="mt-4 flex items-center justify-between gap-2 border-t border-slate-100 pt-3">
          <div className="flex items-center gap-3">
            <span
              className={cn(
                "inline-flex items-center gap-1 text-xs font-medium",
                cluster.quorum ? "text-green-600" : "text-red-600"
              )}
            >
              {cluster.quorum ? <ShieldCheck className="h-3.5 w-3.5" /> : <ShieldAlert className="h-3.5 w-3.5" />}
              {cluster.quorum ? "Quorum" : "No quorum"}
            </span>
            <span className="h-3 w-px bg-slate-200" />
            <span
              className={cn(
                "inline-flex items-center gap-1 text-xs font-medium",
                cluster.haEnabled ? "text-blue-600" : "text-slate-400"
              )}
            >
              {cluster.haEnabled ? <Zap className="h-3.5 w-3.5" /> : <ZapOff className="h-3.5 w-3.5" />}
              {cluster.haEnabled ? "HA enabled" : "HA disabled"}
            </span>
          </div>
          <span className="text-[11px] text-slate-400">{formatGiB(cluster.storageGiB)} storage</span>
        </div>
      </div>
    </div>
  );
}

export default function ClustersPage() {
  const [clusters, setClusters] = useState<Cluster[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [stateFilter, setStateFilter] = useState<StateFilter>("all");

  const fetchClusters = useCallback(async (): Promise<Cluster[]> => {
    const res = (await api.getClusters()) as unknown as { data: Cluster[] };
    return res.data ?? [];
  }, []);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await fetchClusters();
      setClusters(data);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to load clusters");
    } finally {
      setLoading(false);
    }
  }, [fetchClusters]);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const data = await fetchClusters();
        if (active) setClusters(data);
      } catch (e) {
        if (active) setError(e instanceof Error ? e.message : "Failed to load clusters");
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [fetchClusters]);

  const counts = useMemo<Record<StateFilter, number>>(
    () => ({
      all: clusters.length,
      healthy: clusters.filter((c) => c.state === "healthy").length,
      degraded: clusters.filter((c) => c.state === "degraded").length,
      critical: clusters.filter((c) => c.state === "critical").length,
      unknown: clusters.filter((c) => c.state === "unknown").length,
    }),
    [clusters]
  );

  const filtered = useMemo(
    () => clusters.filter((c) => stateFilter === "all" || c.state === stateFilter),
    [clusters, stateFilter]
  );

  const totalNodes = clusters.reduce((sum, c) => sum + c.nodes, 0);
  const onlineNodes = clusters.reduce((sum, c) => sum + c.nodesOnline, 0);
  const totalVms = clusters.reduce((sum, c) => sum + c.vms, 0);
  const runningVms = clusters.reduce((sum, c) => sum + c.vmsRunning, 0);
  const haClusters = clusters.filter((c) => c.haEnabled).length;

  if (loading && clusters.length === 0) {
    return (
      <AppShell>
        <LoadingState text="Loading clusters..." />
      </AppShell>
    );
  }

  if (error) {
    return (
      <AppShell>
        <ErrorState message={error} retry={load} />
      </AppShell>
    );
  }

  return (
    <AppShell>
      <PageHeader
        title="Clusters"
        subtitle="Cluster topology, quorum state, and high-availability posture"
        breadcrumbs={[{ label: "Infrastructure" }, { label: "Clusters" }]}
        actions={
          <button
            onClick={load}
            disabled={loading}
            className="flex items-center gap-1.5 rounded-lg border bg-white px-3 py-1.5 text-sm font-medium text-slate-600 shadow-sm hover:bg-slate-50 disabled:opacity-60"
          >
            <RefreshCw className={cn("h-4 w-4", loading && "animate-spin")} />
            Refresh
          </button>
        }
      />

      <div className="mb-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <MetricCard
          label="Clusters"
          value={clusters.length}
          sub={`${counts.healthy} healthy · ${counts.degraded} degraded`}
          icon={<Layers className="h-4 w-4" />}
        />
        <MetricCard
          label="Nodes Online"
          value={`${onlineNodes}/${totalNodes}`}
          sub="across all clusters"
          icon={<Server className="h-4 w-4" />}
        />
        <MetricCard
          label="Virtual Machines"
          value={`${runningVms}/${totalVms}`}
          sub="running"
          icon={<Monitor className="h-4 w-4" />}
        />
        <MetricCard
          label="HA Coverage"
          value={`${haClusters}/${clusters.length}`}
          sub="clusters with HA enabled"
          icon={haClusters > 0 ? <ShieldCheck className="h-4 w-4" /> : <AlertTriangle className="h-4 w-4" />}
        />
      </div>

      <div className="mb-3 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-2">
          <h2 className="text-sm font-semibold text-slate-700">Cluster Overview</h2>
          <span className="rounded-full bg-slate-200/70 px-2 py-0.5 text-xs font-medium text-slate-600">
            {filtered.length}
          </span>
        </div>
        <div className="flex items-center gap-1 self-start overflow-x-auto rounded-lg border bg-white p-1 shadow-sm">
          {stateFilters.map((filter) => (
            <FilterChip
              key={filter.value}
              label={filter.label}
              count={counts[filter.value]}
              active={stateFilter === filter.value}
              onClick={() => setStateFilter(filter.value)}
            />
          ))}
        </div>
      </div>

      {clusters.length === 0 ? (
        <div className="rounded-lg border bg-white shadow-sm">
          <EmptyState
            icon={Layers}
            title="No clusters registered"
            description="Create a cluster to pool hypervisor nodes and schedule virtual machines."
            action={
              <button
                onClick={() => setClusters(mockClusters)}
                className="rounded-lg border bg-white px-4 py-2 text-sm font-medium text-slate-600 shadow-sm hover:bg-slate-50"
              >
                Load sample data
              </button>
            }
          />
        </div>
      ) : filtered.length === 0 ? (
        <div className="rounded-lg border bg-white shadow-sm">
          <EmptyState
            icon={Search}
            title="No matching clusters"
            description="No clusters match the selected health state."
            action={
              <button
                onClick={() => setStateFilter("all")}
                className="rounded-lg border bg-white px-4 py-2 text-sm font-medium text-slate-600 shadow-sm hover:bg-slate-50"
              >
                Clear filter
              </button>
            }
          />
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {filtered.map((cluster) => (
            <ClusterCard key={cluster.id} cluster={cluster} />
          ))}
        </div>
      )}
    </AppShell>
  );
}