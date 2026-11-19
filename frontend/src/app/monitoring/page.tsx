"use client";

import { useMemo, useState } from "react";
import { AppShell } from "@/components/layout/AppShell";
import { PageHeader } from "@/components/ui/PageHeader";
import { MetricCard } from "@/components/ui/MetricCard";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { ResourceBar } from "@/components/ui/ResourceBar";
import { Card, FilterChip, Toolbar } from "@/components/ui/Primitives";
import { LoadingState, ErrorState, EmptyState } from "@/components/ui/States";
import { api } from "@/lib/api";
import { mockMetricsHistory, mockMonitoringEvents } from "@/lib/mock-data";
import type { Cluster, MetricPoint } from "@/lib/types";
import { useAsyncData } from "@/lib/use-async-data";
import { cn, formatDateTime } from "@/lib/utils";
import {
  Activity, Cpu, MemoryStick, HardDrive, Network, RefreshCw,
  ArrowUpRight, CircleCheck, AlertTriangle, Info, XCircle,
} from "lucide-react";

type Range = "1h" | "6h" | "24h" | "7d";
const RANGES: Range[] = ["1h", "6h", "24h", "7d"];
type MetricKey = "cpu" | "memory" | "disk" | "network";

const SERIES_COUNT: Record<Range, number> = { "1h": 12, "6h": 18, "24h": 24, "7d": 28 };

function buildSeries(range: Range, key: MetricKey): MetricPoint[] {
  if (range === "24h") {
    return mockMetricsHistory.map((p) => ({
      timestamp: p.timestamp,
      cpu: p.cpu,
      memory: p.memory,
      disk: p.disk,
      network: p.network,
    }));
  }
  const count = SERIES_COUNT[range];
  const avg = mockMetricsHistory.reduce((sum, p) => sum + p[key], 0) / mockMetricsHistory.length;
  const phase = key === "cpu" ? 0 : key === "memory" ? 1.1 : key === "disk" ? 2.2 : 3.3;
  return Array.from({ length: count }, (_, i) => {
    const wave = Math.sin((i / count) * Math.PI * 2 + phase);
    const noise = ((i * 29) % 13) - 6;
    const value = Math.round(Math.max(3, Math.min(98, avg + wave * 14 + noise)));
    const label =
      range === "7d"
        ? `Day ${i + 1}`
        : range === "1h"
          ? `${i * 5}m`
          : `${String(Math.floor((i / count) * 24)).padStart(2, "0")}:00`;
    return { timestamp: label, cpu: value, memory: value, disk: value, network: value };
  });
}

function BarChart({ points, metric, barClass }: { points: MetricPoint[]; metric: MetricKey; barClass: string }) {
  const max = Math.max(...points.map((p) => p[metric]), 1);
  return (
    <div>
      <div className="relative flex h-32 items-end gap-[3px] border-b border-slate-100">
        {points.map((p, i) => (
          <div
            key={i}
            className="group relative flex h-full flex-1 items-end"
            title={`${p.timestamp} · ${p[metric]}%`}
          >
            <div
              className={cn("w-full rounded-t-sm transition-opacity group-hover:opacity-80", barClass)}
              style={{ height: `${Math.max(4, (p[metric] / max) * 100)}%` }}
            />
          </div>
        ))}
      </div>
      <div className="mt-1.5 flex justify-between text-[10px] text-slate-400">
        <span>{points[0]?.timestamp}</span>
        <span>{points[Math.floor(points.length / 2)]?.timestamp}</span>
        <span>{points[points.length - 1]?.timestamp}</span>
      </div>
    </div>
  );
}

const EVENT_DOT: Record<string, string> = {
  critical: "bg-red-500",
  warning: "bg-amber-500",
  info: "bg-blue-500",
};

export function MonitoringContent() {
  const [range, setRange] = useState<Range>("24h");
  const { data, loading, error, reload } = useAsyncData(async () => {
    const [metrics, clusters, nodes] = await Promise.all([
      api.getDashboardMetrics(),
      api.getClusters(),
      api.getNodes(),
    ]);
    return { metrics, clusters: clusters.data, nodes: nodes.data };
  }, "monitoring");

  const series = useMemo(
    () => ({
      cpu: buildSeries(range, "cpu"),
      memory: buildSeries(range, "memory"),
      disk: buildSeries(range, "disk"),
      network: buildSeries(range, "network"),
    }),
    [range]
  );

  if (loading && !data) {
    return (
      <AppShell>
        <LoadingState text="Loading monitoring data..." />
      </AppShell>
    );
  }

  if (error) {
    return (
      <AppShell>
        <ErrorState message={error} retry={reload} />
      </AppShell>
    );
  }

  if (!data) return null;

  const { metrics, clusters, nodes } = data;
  const charts: {
    key: MetricKey;
    label: string;
    value: string;
    sub: string;
    icon: React.ReactNode;
    bar: string;
    trend: string;
    positive: boolean;
  }[] = [
    {
      key: "cpu",
      label: "CPU",
      value: `${metrics.cpuUtilPct}%`,
      sub: `${metrics.totalNodes} nodes · ${metrics.totalVms} VMs`,
      icon: <Cpu className="h-4 w-4" />,
      bar: "bg-blue-500",
      trend: "+4.2%",
      positive: false,
    },
    {
      key: "memory",
      label: "Memory",
      value: `${metrics.memUtilPct}%`,
      sub: "Across all clusters",
      icon: <MemoryStick className="h-4 w-4" />,
      bar: "bg-emerald-500",
      trend: "+1.8%",
      positive: false,
    },
    {
      key: "disk",
      label: "Disk I/O",
      value: "34%",
      sub: "1.8 GB/s read · 920 MB/s write",
      icon: <HardDrive className="h-4 w-4" />,
      bar: "bg-amber-500",
      trend: "-2.1%",
      positive: true,
    },
    {
      key: "network",
      label: "Network",
      value: "842 Mbps",
      sub: "br-prod · 28 VMs attached",
      icon: <Network className="h-4 w-4" />,
      bar: "bg-cyan-500",
      trend: "+12.6%",
      positive: false,
    },
  ];

  const onlineNodes = nodes.filter((n) => n.state === "online");

  return (
    <AppShell>
      <PageHeader
        title="Monitoring"
        subtitle="Real-time resource utilization, performance trends and platform events"
        actions={
          <>
            <Toolbar>
              {RANGES.map((r) => (
                <FilterChip key={r} active={range === r} onClick={() => setRange(r)}>
                  {r}
                </FilterChip>
              ))}
            </Toolbar>
            <button
              onClick={reload}
              className="flex items-center gap-1.5 rounded-lg border bg-white px-3 py-1.5 text-sm font-medium text-slate-600 hover:bg-slate-50"
            >
              <RefreshCw className={cn("h-4 w-4", loading && "animate-spin")} /> Refresh
            </button>
          </>
        }
      />

      <div className="mb-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {charts.map((c) => (
          <MetricCard
            key={c.key}
            label={c.label}
            value={c.value}
            sub={c.sub}
            icon={c.icon}
            trend={{ value: c.trend, positive: c.positive }}
          />
        ))}
      </div>

      <div className="mb-6 grid gap-4 lg:grid-cols-2">
        {charts.map((c) => (
          <Card
            key={c.key}
            title={`${c.label} utilization`}
            subtitle={`Last ${range} · ${series[c.key].length} samples`}
            actions={<span className="text-xs font-medium text-slate-500">{c.value}</span>}
          >
            <BarChart points={series[c.key]} metric={c.key} barClass={c.bar} />
          </Card>
        ))}
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <div className="space-y-4 lg:col-span-2">
          <Card title="Cluster utilization" subtitle="CPU, memory and storage pressure per cluster">
            <div className="space-y-5">
              {clusters.map((cluster) => (
                <ClusterUtilization key={cluster.id} cluster={cluster} />
              ))}
            </div>
          </Card>

          <Card title="Node utilization" subtitle="Live hypervisor host load">
            {onlineNodes.length === 0 ? (
              <EmptyState title="No nodes online" description="All hypervisor nodes are currently unreachable." />
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b text-left text-xs font-semibold uppercase tracking-wider text-slate-500">
                      <th className="pb-2 pr-4">Node</th>
                      <th className="pb-2 pr-4">State</th>
                      <th className="pb-2 pr-4">CPU</th>
                      <th className="pb-2 pr-4">Memory</th>
                      <th className="pb-2">Disk</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {onlineNodes.map((node) => (
                      <tr key={node.id}>
                        <td className="py-2.5 pr-4">
                          <div className="font-medium text-slate-800">{node.name}</div>
                          <div className="text-xs text-slate-400">{node.cpuModel}</div>
                        </td>
                        <td className="py-2.5 pr-4"><StatusBadge status={node.state} /></td>
                        <td className="w-32 py-2.5 pr-4"><ResourceBar label="" value={node.cpuUtilPct} /></td>
                        <td className="w-32 py-2.5 pr-4"><ResourceBar label="" value={node.memUtilPct} color="green" /></td>
                        <td className="w-32 py-2.5"><ResourceBar label="" value={node.diskUtilPct} color="amber" /></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Card>
        </div>

        <Card
          title="Event timeline"
          subtitle="Latest platform events"
          actions={<Activity className="h-4 w-4 text-slate-400" />}
          bodyClassName="p-4"
        >
          {mockMonitoringEvents.length === 0 ? (
            <EmptyState title="No events" description="Events will appear here as they occur." />
          ) : (
            <ol className="relative space-y-4 before:absolute before:bottom-2 before:left-[5px] before:top-2 before:w-px before:bg-slate-200">
              {mockMonitoringEvents.map((event) => (
                <li key={event.id} className="relative pl-6">
                  <span
                    className={cn(
                      "absolute left-0 top-1.5 h-2.5 w-2.5 rounded-full ring-2 ring-white",
                      EVENT_DOT[event.severity] ?? "bg-slate-400"
                    )}
                  />
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-xs font-semibold text-slate-700">{event.title}</span>
                    <StatusBadge status={event.severity} />
                  </div>
                  <p className="mt-0.5 text-xs text-slate-500">{event.description}</p>
                  <p className="mt-0.5 text-[11px] text-slate-400">
                    {formatDateTime(event.timestamp)} · {event.source}
                  </p>
                </li>
              ))}
            </ol>
          )}
        </Card>
      </div>
    </AppShell>
  );
}

function ClusterUtilization({ cluster }: { cluster: Cluster }) {
  const Icon =
    cluster.state === "healthy" ? CircleCheck : cluster.state === "degraded" ? AlertTriangle : XCircle;
  return (
    <div className="rounded-lg border bg-slate-50/40 p-3">
      <div className="mb-3 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Icon
            className={cn(
              "h-4 w-4",
              cluster.state === "healthy"
                ? "text-green-500"
                : cluster.state === "degraded"
                  ? "text-amber-500"
                  : "text-red-500"
            )}
          />
          <span className="text-sm font-medium text-slate-800">{cluster.name}</span>
          <StatusBadge status={cluster.state} />
        </div>
        <span className="text-xs text-slate-500">
          {cluster.nodesOnline}/{cluster.nodes} nodes · {cluster.vmsRunning}/{cluster.vms} VMs
        </span>
      </div>
      <div className="grid gap-3 sm:grid-cols-3">
        <ResourceBar label="CPU" value={cluster.cpuUtilPct} />
        <ResourceBar label="Memory" value={cluster.memUtilPct} color="green" />
        <ResourceBar label="Storage" value={cluster.storageUtilPct} color="amber" />
      </div>
      <div className="mt-2 flex items-center gap-4 text-[11px] text-slate-400">
        <span className="flex items-center gap-1">
          {cluster.quorum ? <CircleCheck className="h-3 w-3 text-green-500" /> : <AlertTriangle className="h-3 w-3 text-amber-500" />}
          Quorum {cluster.quorum ? "maintained" : "at risk"}
        </span>
        <span className="flex items-center gap-1">
          {cluster.haEnabled ? <CircleCheck className="h-3 w-3 text-green-500" /> : <Info className="h-3 w-3 text-slate-400" />}
          HA {cluster.haEnabled ? "enabled" : "disabled"}
        </span>
        <span className="ml-auto flex items-center gap-1">
          <ArrowUpRight className="h-3 w-3 text-slate-300" /> 24h peak {Math.min(99, cluster.cpuUtilPct + 8)}%
        </span>
      </div>
    </div>
  );
}

export default function MonitoringPage() {
  return <MonitoringContent />;
}