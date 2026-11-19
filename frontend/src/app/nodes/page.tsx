"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Activity,
  AlertTriangle,
  CheckCircle2,
  Cpu,
  MemoryStick,
  Network,
  Plug,
  PlugZap,
  RefreshCw,
  Search,
  Server,
  ServerCog,
  X,
} from "lucide-react";
import { AppShell } from "@/components/layout/AppShell";
import { PageHeader } from "@/components/ui/PageHeader";
import { MetricCard } from "@/components/ui/MetricCard";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { DataTable, type Column } from "@/components/ui/DataTable";
import { ResourceBar } from "@/components/ui/ResourceBar";
import { EmptyState, ErrorState, LoadingState } from "@/components/ui/States";
import { api } from "@/lib/api";
import { mockNodes } from "@/lib/mock-data";
import type { HypervisorNode, NodeState } from "@/lib/types";
import { cn } from "@/lib/utils";

type NodeRow = HypervisorNode & Record<string, unknown>;
type StateFilter = "all" | NodeState;

const stateFilters: { value: StateFilter; label: string }[] = [
  { value: "all", label: "All" },
  { value: "online", label: "Online" },
  { value: "offline", label: "Offline" },
  { value: "maintenance", label: "Maintenance" },
];

const healthStyles: Record<
  HypervisorNode["hwHealth"],
  { wrap: string; text: string; icon: React.ComponentType<{ className?: string }>; label: string }
> = {
  ok: {
    wrap: "border-green-200 bg-green-50",
    text: "text-green-700",
    icon: CheckCircle2,
    label: "All hardware checks passed",
  },
  warning: {
    wrap: "border-amber-200 bg-amber-50",
    text: "text-amber-700",
    icon: AlertTriangle,
    label: "Hardware warnings detected",
  },
  critical: {
    wrap: "border-red-200 bg-red-50",
    text: "text-red-700",
    icon: AlertTriangle,
    label: "Critical hardware fault detected",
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

function AgentBadge({ connected }: { connected: boolean }) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-xs font-medium",
        connected
          ? "border-green-200 bg-green-50 text-green-700"
          : "border-red-200 bg-red-50 text-red-700"
      )}
    >
      {connected ? <PlugZap className="h-3 w-3" /> : <Plug className="h-3 w-3" />}
      {connected ? "Connected" : "Disconnected"}
    </span>
  );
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

function Detail({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-4 border-b border-slate-100 py-2 text-sm first:pt-0 last:border-0 last:pb-0">
      <span className="text-slate-500">{label}</span>
      <span className="text-right font-medium text-slate-800">{children}</span>
    </div>
  );
}

function Section({
  icon: Icon,
  title,
  children,
}: {
  icon: React.ComponentType<{ className?: string }>;
  title: string;
  children: React.ReactNode;
}) {
  return (
    <section>
      <h3 className="mb-2 flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-slate-500">
        <Icon className="h-3.5 w-3.5" />
        {title}
      </h3>
      <div className="rounded-lg border border-slate-200 bg-slate-50/50 p-3">{children}</div>
    </section>
  );
}

function NodeDrawer({ node, onClose }: { node: HypervisorNode; onClose: () => void }) {
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = previous;
    };
  }, [onClose]);

  const health = healthStyles[node.hwHealth];
  const HealthIcon = health.icon;

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end"
      role="dialog"
      aria-modal="true"
      aria-label={`${node.name} details`}
    >
      <button
        className="absolute inset-0 cursor-default bg-slate-900/30 backdrop-blur-[2px]"
        onClick={onClose}
        aria-label="Close details"
      />
      <div className="relative flex h-full w-full max-w-md flex-col bg-white shadow-2xl">
        <div className="flex items-start justify-between gap-3 border-b border-slate-200 p-5">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-slate-100 text-slate-500">
              <Server className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-base font-semibold text-slate-900">{node.name}</h2>
              <p className="text-xs text-slate-400">
                {node.id} · {node.cluster}
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="rounded-md p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
            aria-label="Close panel"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 space-y-5 overflow-y-auto p-5">
          <div className={cn("flex items-start gap-3 rounded-lg border p-3", health.wrap)}>
            <HealthIcon className={cn("mt-0.5 h-4 w-4 shrink-0", health.text)} />
            <div>
              <div className={cn("text-sm font-medium", health.text)}>{health.label}</div>
              <div className="mt-0.5 text-xs text-slate-500">
                Last hardware poll just now · {node.managementIp}
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <StatusBadge status={node.state} size="md" />
            <StatusBadge status={node.hwHealth} size="md" />
            <AgentBadge connected={node.agentConnected} />
          </div>

          <Section icon={Cpu} title="Compute">
            <Detail label="CPU Model">{node.cpuModel}</Detail>
            <Detail label="Cores / Threads">
              {node.cpuCores} cores / {node.cpuThreads} threads
            </Detail>
            <Detail label="Memory">
              {node.memoryUsedGiB} GiB used of {node.memoryGiB} GiB
            </Detail>
            <Detail label="Uptime">{node.uptimeDays} days</Detail>
          </Section>

          <Section icon={Network} title="Network & Storage">
            <Detail label="Management IP">
              <span className="font-mono text-xs">{node.managementIp}</span>
            </Detail>
            <Detail label="NICs">{node.nics}</Detail>
            <Detail label="Disks">{node.disks}</Detail>
          </Section>

          <Section icon={ServerCog} title="Virtualization">
            <Detail label="Node ID">{node.id}</Detail>
            <Detail label="Cluster">{node.cluster}</Detail>
            <Detail label="libvirt Version">
              <span className="font-mono text-xs">{node.libvirtVersion}</span>
            </Detail>
            <Detail label="Agent">
              <AgentBadge connected={node.agentConnected} />
            </Detail>
          </Section>

          <Section icon={Activity} title="Utilization">
            <div className="space-y-3">
              <ResourceBar label="CPU" value={node.cpuUtilPct} color={utilColor(node.cpuUtilPct)} />
              <ResourceBar label="Memory" value={node.memUtilPct} color={utilColor(node.memUtilPct)} />
              <ResourceBar label="Disk" value={node.diskUtilPct} color={utilColor(node.diskUtilPct)} />
            </div>
          </Section>
        </div>

        <div className="border-t border-slate-200 p-4">
          <button
            onClick={onClose}
            className="w-full rounded-lg border bg-white px-4 py-2 text-sm font-medium text-slate-600 hover:bg-slate-50"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
}

const columns: Column<NodeRow>[] = [
  {
    key: "name",
    header: "Name",
    sortable: true,
    className: "min-w-[180px]",
    render: (row) => (
      <div className="flex items-center gap-2">
        <span className="flex h-7 w-7 items-center justify-center rounded-md bg-slate-100 text-slate-500">
          <Server className="h-3.5 w-3.5" />
        </span>
        <div>
          <div className="font-medium text-slate-900">{row.name}</div>
          <div className="text-[11px] text-slate-400">{row.id}</div>
        </div>
      </div>
    ),
  },
  {
    key: "state",
    header: "State",
    sortable: true,
    className: "w-[120px]",
    render: (row) => <StatusBadge status={row.state} />,
  },
  {
    key: "cluster",
    header: "Cluster",
    sortable: true,
    className: "w-[110px]",
    render: (row) => <span className="text-slate-600">{row.cluster}</span>,
  },
  {
    key: "cpuModel",
    header: "CPU Model",
    sortable: true,
    className: "min-w-[190px]",
    render: (row) => <span className="text-slate-600">{row.cpuModel}</span>,
  },
  {
    key: "cpuCores",
    header: "Cores",
    sortable: true,
    className: "w-[110px] whitespace-nowrap",
    render: (row) => (
      <span>
        <span className="font-medium text-slate-800">{row.cpuCores}C</span>
        <span className="text-slate-400"> / {row.cpuThreads}T</span>
      </span>
    ),
  },
  {
    key: "memoryGiB",
    header: "Memory",
    sortable: true,
    className: "w-[140px] whitespace-nowrap",
    render: (row) => (
      <span className="text-slate-600">
        <span className="font-medium text-slate-800">{row.memoryUsedGiB}</span>
        <span className="text-slate-400"> / {row.memoryGiB} GiB</span>
      </span>
    ),
  },
  {
    key: "cpuUtilPct",
    header: "CPU %",
    sortable: true,
    className: "w-[120px]",
    render: (row) => (
      <div className="w-24">
        <ResourceBar label="CPU" value={row.cpuUtilPct} color={utilColor(row.cpuUtilPct)} />
      </div>
    ),
  },
  {
    key: "memUtilPct",
    header: "Mem %",
    sortable: true,
    className: "w-[120px]",
    render: (row) => (
      <div className="w-24">
        <ResourceBar label="Mem" value={row.memUtilPct} color={utilColor(row.memUtilPct)} />
      </div>
    ),
  },
  {
    key: "diskUtilPct",
    header: "Disk %",
    sortable: true,
    className: "w-[120px]",
    render: (row) => (
      <div className="w-24">
        <ResourceBar label="Disk" value={row.diskUtilPct} color={utilColor(row.diskUtilPct)} />
      </div>
    ),
  },
  {
    key: "uptimeDays",
    header: "Uptime",
    sortable: true,
    className: "w-[90px] whitespace-nowrap",
    render: (row) => (
      <span className="text-slate-600">{row.uptimeDays === 0 ? "—" : `${row.uptimeDays}d`}</span>
    ),
  },
  {
    key: "managementIp",
    header: "IP",
    sortable: true,
    className: "w-[120px]",
    render: (row) => <span className="font-mono text-xs text-slate-600">{row.managementIp}</span>,
  },
  {
    key: "agentConnected",
    header: "Agent",
    sortable: true,
    className: "w-[130px]",
    render: (row) => <AgentBadge connected={row.agentConnected} />,
  },
  {
    key: "hwHealth",
    header: "HW Health",
    sortable: true,
    className: "w-[110px]",
    render: (row) => <StatusBadge status={row.hwHealth} />,
  },
];

export default function NodesPage() {
  const [nodes, setNodes] = useState<HypervisorNode[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [stateFilter, setStateFilter] = useState<StateFilter>("all");
  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState<HypervisorNode | null>(null);

  const fetchNodes = useCallback(async (): Promise<HypervisorNode[]> => {
    const res = (await api.getNodes()) as unknown as { data: HypervisorNode[] };
    return res.data ?? [];
  }, []);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await fetchNodes();
      setNodes(data);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to load nodes");
    } finally {
      setLoading(false);
    }
  }, [fetchNodes]);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const data = await fetchNodes();
        if (active) setNodes(data);
      } catch (e) {
        if (active) setError(e instanceof Error ? e.message : "Failed to load nodes");
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [fetchNodes]);

  const closeDrawer = useCallback(() => setSelected(null), []);

  const counts = useMemo<Record<StateFilter, number>>(
    () => ({
      all: nodes.length,
      online: nodes.filter((n) => n.state === "online").length,
      offline: nodes.filter((n) => n.state === "offline").length,
      maintenance: nodes.filter((n) => n.state === "maintenance").length,
      warning: nodes.filter((n) => n.state === "warning").length,
    }),
    [nodes]
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return nodes.filter((node) => {
      const matchesState = stateFilter === "all" || node.state === stateFilter;
      const matchesQuery =
        q.length === 0 ||
        node.name.toLowerCase().includes(q) ||
        node.managementIp.toLowerCase().includes(q) ||
        node.cluster.toLowerCase().includes(q) ||
        node.cpuModel.toLowerCase().includes(q);
      return matchesState && matchesQuery;
    });
  }, [nodes, stateFilter, query]);

  const online = useMemo(() => nodes.filter((n) => n.state === "online"), [nodes]);
  const avgCpu = online.length
    ? Math.round(online.reduce((sum, n) => sum + n.cpuUtilPct, 0) / online.length)
    : 0;
  const avgMem = online.length
    ? Math.round(online.reduce((sum, n) => sum + n.memUtilPct, 0) / online.length)
    : 0;
  const totalCores = nodes.reduce((sum, n) => sum + n.cpuCores, 0);
  const totalMemory = nodes.reduce((sum, n) => sum + n.memoryGiB, 0);
  const hwAlerts = nodes.filter((n) => n.hwHealth !== "ok").length;
  const disconnected = nodes.filter((n) => !n.agentConnected).length;
  const rows = nodes as unknown as NodeRow[];

  if (loading && nodes.length === 0) {
    return (
      <AppShell>
        <LoadingState text="Loading hypervisor nodes..." />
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
        title="Hosts & Nodes"
        subtitle="Physical hypervisor inventory, hardware health, and agent connectivity"
        breadcrumbs={[{ label: "Infrastructure" }, { label: "Hosts & Nodes" }]}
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
          label="Total Nodes"
          value={nodes.length}
          sub={`${counts.online} online · ${counts.offline} offline`}
          icon={<Server className="h-4 w-4" />}
        />
        <MetricCard
          label="CPU Cores"
          value={totalCores}
          sub={`${avgCpu}% average utilization`}
          icon={<Cpu className="h-4 w-4" />}
        />
        <MetricCard
          label="Memory"
          value={formatGiB(totalMemory)}
          sub={`${avgMem}% average utilization`}
          icon={<MemoryStick className="h-4 w-4" />}
        />
        <MetricCard
          label="Hardware Alerts"
          value={hwAlerts}
          sub={`${disconnected} agent${disconnected === 1 ? "" : "s"} disconnected`}
          icon={<AlertTriangle className="h-4 w-4" />}
        />
      </div>

      <div className="mb-3 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex items-center gap-2">
          <h2 className="text-sm font-semibold text-slate-700">Inventory</h2>
          <span className="rounded-full bg-slate-200/70 px-2 py-0.5 text-xs font-medium text-slate-600">
            {filtered.length}
          </span>
        </div>
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
          <div className="relative">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search nodes, IPs, clusters..."
              className="w-full rounded-lg border bg-white py-1.5 pl-8 pr-3 text-sm shadow-sm outline-none placeholder:text-slate-400 focus:border-blue-400 focus:ring-2 focus:ring-blue-100 sm:w-64"
            />
          </div>
          <div className="flex items-center gap-1 overflow-x-auto rounded-lg border bg-white p-1 shadow-sm">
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
      </div>

      {nodes.length === 0 ? (
        <div className="rounded-lg border bg-white shadow-sm">
          <EmptyState
            icon={Server}
            title="No hypervisor nodes registered"
            description="Add a hypervisor to start managing compute capacity and virtual machines."
            action={
              <button
                onClick={() => setNodes(mockNodes)}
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
            title="No matching nodes"
            description="Try a different search term or clear the state filter."
            action={
              <button
                onClick={() => {
                  setQuery("");
                  setStateFilter("all");
                }}
                className="rounded-lg border bg-white px-4 py-2 text-sm font-medium text-slate-600 shadow-sm hover:bg-slate-50"
              >
                Clear filters
              </button>
            }
          />
        </div>
      ) : (
        <DataTable
          key={`${stateFilter}-${query}`}
          columns={columns}
          data={rows}
          pageSize={10}
          onRowClick={(row) => setSelected(row)}
          emptyMessage="No nodes found"
        />
      )}

      {selected && <NodeDrawer node={selected} onClose={closeDrawer} />}
    </AppShell>
  );
}