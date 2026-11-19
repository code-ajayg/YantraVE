"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Activity,
  GitBranch,
  Monitor,
  Network,
  RefreshCw,
  Router,
  Search,
  Waypoints,
} from "lucide-react";
import { AppShell } from "@/components/layout/AppShell";
import { PageHeader } from "@/components/ui/PageHeader";
import { MetricCard } from "@/components/ui/MetricCard";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { DataTable, type Column } from "@/components/ui/DataTable";
import { ResourceBar } from "@/components/ui/ResourceBar";
import { EmptyState, ErrorState, LoadingState } from "@/components/ui/States";
import { api } from "@/lib/api";
import { mockNetworks } from "@/lib/mock-data";
import type { VirtualNetwork } from "@/lib/types";
import { cn } from "@/lib/utils";

type NetworkRow = VirtualNetwork & Record<string, unknown>;
type TypeFilter = "all" | VirtualNetwork["type"];

const typeFilters: { value: TypeFilter; label: string }[] = [
  { value: "all", label: "All" },
  { value: "bridge", label: "Bridge" },
  { value: "vlan", label: "VLAN" },
  { value: "nat", label: "NAT" },
];

const typeStyles: Record<
  VirtualNetwork["type"],
  { label: string; classes: string; icon: React.ComponentType<{ className?: string }> }
> = {
  bridge: {
    label: "Bridge",
    classes: "border-blue-200 bg-blue-50 text-blue-700",
    icon: Network,
  },
  vlan: {
    label: "VLAN",
    classes: "border-violet-200 bg-violet-50 text-violet-700",
    icon: GitBranch,
  },
  nat: {
    label: "NAT",
    classes: "border-amber-200 bg-amber-50 text-amber-700",
    icon: Router,
  },
};

function utilColor(value: number): "green" | "amber" | "red" {
  if (value >= 85) return "red";
  if (value >= 65) return "amber";
  return "green";
}

function TypeBadge({ type }: { type: VirtualNetwork["type"] }) {
  const style = typeStyles[type];
  const Icon = style.icon;
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-md border px-2 py-0.5 text-xs font-medium",
        style.classes
      )}
    >
      <Icon className="h-3 w-3" />
      {style.label}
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

const columns: Column<NetworkRow>[] = [
  {
    key: "name",
    header: "Name",
    sortable: true,
    className: "min-w-[170px]",
    render: (row) => (
      <div>
        <div className="font-medium text-slate-900">{row.name}</div>
        <div className="text-[11px] text-slate-400">{row.id}</div>
      </div>
    ),
  },
  {
    key: "type",
    header: "Type",
    sortable: true,
    className: "w-[110px]",
    render: (row) => <TypeBadge type={row.type} />,
  },
  {
    key: "state",
    header: "State",
    sortable: true,
    className: "w-[100px]",
    render: (row) => <StatusBadge status={row.state} />,
  },
  {
    key: "mtu",
    header: "MTU",
    sortable: true,
    className: "w-[90px]",
    render: (row) => <span className="font-mono text-xs text-slate-600">{row.mtu}</span>,
  },
  {
    key: "vlanId",
    header: "VLAN ID",
    sortable: true,
    className: "w-[100px]",
    render: (row) => (
      <span className={row.vlanId ? "font-mono text-xs text-slate-700" : "text-xs text-slate-400"}>
        {row.vlanId ? row.vlanId : "Untagged"}
      </span>
    ),
  },
  {
    key: "ipConfig",
    header: "IP Config",
    sortable: true,
    className: "min-w-[150px]",
    render: (row) => <span className="font-mono text-xs text-slate-600">{row.ipConfig}</span>,
  },
  {
    key: "attachedVms",
    header: "Attached VMs",
    sortable: true,
    className: "w-[120px]",
    render: (row) => (
      <span className="inline-flex items-center gap-1.5 text-slate-700">
        <Monitor className="h-3.5 w-3.5 text-slate-400" />
        {row.attachedVms}
      </span>
    ),
  },
  {
    key: "utilizationPct",
    header: "Utilization",
    sortable: true,
    className: "w-[160px]",
    render: (row) => (
      <div className="w-36">
        <ResourceBar
          label="Utilization"
          value={row.utilizationPct}
          color={utilColor(row.utilizationPct)}
        />
      </div>
    ),
  },
  {
    key: "physicalInterface",
    header: "Physical Interface",
    sortable: true,
    className: "w-[150px]",
    render: (row) => (
      <span className="rounded border border-slate-200 bg-slate-50 px-1.5 py-0.5 font-mono text-xs text-slate-600">
        {row.physicalInterface}
      </span>
    ),
  },
];

export default function NetworkingPage() {
  const [networks, setNetworks] = useState<VirtualNetwork[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [typeFilter, setTypeFilter] = useState<TypeFilter>("all");
  const [query, setQuery] = useState("");

  const fetchNetworks = useCallback(async (): Promise<VirtualNetwork[]> => {
    const res = (await api.getNetworks()) as unknown as { data: VirtualNetwork[] };
    return res.data ?? [];
  }, []);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await fetchNetworks();
      setNetworks(data);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to load virtual networks");
    } finally {
      setLoading(false);
    }
  }, [fetchNetworks]);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const data = await fetchNetworks();
        if (active) setNetworks(data);
      } catch (e) {
        if (active) setError(e instanceof Error ? e.message : "Failed to load virtual networks");
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [fetchNetworks]);

  const counts = useMemo(
    () => ({
      all: networks.length,
      bridge: networks.filter((n) => n.type === "bridge").length,
      vlan: networks.filter((n) => n.type === "vlan").length,
      nat: networks.filter((n) => n.type === "nat").length,
    }),
    [networks]
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return networks.filter((network) => {
      const matchesType = typeFilter === "all" || network.type === typeFilter;
      const matchesQuery =
        q.length === 0 ||
        network.name.toLowerCase().includes(q) ||
        network.ipConfig.toLowerCase().includes(q) ||
        network.physicalInterface.toLowerCase().includes(q);
      return matchesType && matchesQuery;
    });
  }, [networks, typeFilter, query]);

  const upCount = networks.filter((n) => n.state === "up").length;
  const downCount = networks.length - upCount;
  const attachedVms = networks.reduce((sum, n) => sum + n.attachedVms, 0);
  const avgUtil = networks.length
    ? Math.round(networks.reduce((sum, n) => sum + n.utilizationPct, 0) / networks.length)
    : 0;
  const rows = networks as unknown as NetworkRow[];

  if (loading && networks.length === 0) {
    return (
      <AppShell>
        <LoadingState text="Loading virtual networks..." />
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
        title="Networking"
        subtitle="Virtual switches, VLAN segmentation, and physical uplink utilization"
        breadcrumbs={[{ label: "Infrastructure" }, { label: "Networking" }]}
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
          label="Virtual Networks"
          value={networks.length}
          sub={`${upCount} up · ${downCount} down`}
          icon={<Waypoints className="h-4 w-4" />}
        />
        <MetricCard
          label="Active Networks"
          value={upCount}
          sub="ready for workloads"
          icon={<Network className="h-4 w-4" />}
        />
        <MetricCard
          label="Attached VMs"
          value={attachedVms}
          sub="across all networks"
          icon={<Monitor className="h-4 w-4" />}
        />
        <MetricCard
          label="Average Utilization"
          value={`${avgUtil}%`}
          sub="of provisioned bandwidth"
          icon={<Activity className="h-4 w-4" />}
        />
      </div>

      <div className="mb-3 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex items-center gap-2">
          <h2 className="text-sm font-semibold text-slate-700">Virtual Networks</h2>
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
              placeholder="Search networks, IPs, interfaces..."
              className="w-full rounded-lg border bg-white py-1.5 pl-8 pr-3 text-sm shadow-sm outline-none placeholder:text-slate-400 focus:border-blue-400 focus:ring-2 focus:ring-blue-100 sm:w-64"
            />
          </div>
          <div className="flex items-center gap-1 overflow-x-auto rounded-lg border bg-white p-1 shadow-sm">
            {typeFilters.map((filter) => (
              <FilterChip
                key={filter.value}
                label={filter.label}
                count={counts[filter.value]}
                active={typeFilter === filter.value}
                onClick={() => setTypeFilter(filter.value)}
              />
            ))}
          </div>
        </div>
      </div>

      {networks.length === 0 ? (
        <div className="rounded-lg border bg-white shadow-sm">
          <EmptyState
            icon={Network}
            title="No virtual networks configured"
            description="Create a bridge, VLAN, or NAT network to connect virtual machines."
            action={
              <button
                onClick={() => setNetworks(mockNetworks)}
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
            title="No matching networks"
            description="Try a different search term or network type."
            action={
              <button
                onClick={() => {
                  setQuery("");
                  setTypeFilter("all");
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
          key={`${typeFilter}-${query}`}
          columns={columns}
          data={rows}
          pageSize={10}
          emptyMessage="No virtual networks found"
        />
      )}
    </AppShell>
  );
}