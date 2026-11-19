"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  Boxes,
  CheckCircle2,
  Database,
  HardDrive,
  Monitor,
  RefreshCw,
  Search,
  ServerCog,
} from "lucide-react";
import { AppShell } from "@/components/layout/AppShell";
import { PageHeader } from "@/components/ui/PageHeader";
import { MetricCard } from "@/components/ui/MetricCard";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { DataTable, type Column } from "@/components/ui/DataTable";
import { ResourceBar } from "@/components/ui/ResourceBar";
import { EmptyState, ErrorState, LoadingState } from "@/components/ui/States";
import { api } from "@/lib/api";
import { mockStorage } from "@/lib/mock-data";
import type { StoragePool } from "@/lib/types";
import { cn } from "@/lib/utils";

type PoolRow = StoragePool & Record<string, unknown>;
type TypeFilter = "all" | StoragePool["type"];

const typeFilters: { value: TypeFilter; label: string }[] = [
  { value: "all", label: "All" },
  { value: "zfs", label: "ZFS" },
  { value: "nfs", label: "NFS" },
  { value: "iscsi", label: "iSCSI" },
  { value: "lvm", label: "LVM" },
];

const typeStyles: Record<
  StoragePool["type"],
  { label: string; classes: string; icon: React.ComponentType<{ className?: string }> }
> = {
  zfs: {
    label: "ZFS",
    classes: "border-blue-200 bg-blue-50 text-blue-700",
    icon: Database,
  },
  nfs: {
    label: "NFS",
    classes: "border-violet-200 bg-violet-50 text-violet-700",
    icon: HardDrive,
  },
  iscsi: {
    label: "iSCSI",
    classes: "border-amber-200 bg-amber-50 text-amber-700",
    icon: ServerCog,
  },
  lvm: {
    label: "LVM",
    classes: "border-slate-200 bg-slate-100 text-slate-600",
    icon: Boxes,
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

function TypeBadge({ type }: { type: StoragePool["type"] }) {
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

const columns: Column<PoolRow>[] = [
  {
    key: "name",
    header: "Name",
    sortable: true,
    className: "min-w-[180px]",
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
    className: "w-[120px]",
    render: (row) => <StatusBadge status={row.state} />,
  },
  {
    key: "capacityGiB",
    header: "Capacity",
    sortable: true,
    className: "w-[110px] whitespace-nowrap",
    render: (row) => (
      <span className="font-medium text-slate-800">{formatGiB(row.capacityGiB)}</span>
    ),
  },
  {
    key: "usedGiB",
    header: "Used",
    sortable: true,
    className: "w-[160px]",
    render: (row) => {
      const pct = row.capacityGiB > 0 ? Math.round((row.usedGiB / row.capacityGiB) * 100) : 0;
      return (
        <div className="w-36">
          <ResourceBar
            label="Used"
            value={row.usedGiB}
            max={row.capacityGiB || 1}
            unit=" GiB"
            color={utilColor(pct)}
          />
        </div>
      );
    },
  },
  {
    key: "freeGiB",
    header: "Free",
    sortable: true,
    className: "w-[110px] whitespace-nowrap",
    render: (row) => {
      const pct = row.capacityGiB > 0 ? (row.freeGiB / row.capacityGiB) * 100 : 0;
      return (
        <span className={cn("font-medium", pct < 10 ? "text-red-600" : "text-slate-700")}>
          {formatGiB(row.freeGiB)}
        </span>
      );
    },
  },
  {
    key: "protocol",
    header: "Protocol",
    sortable: true,
    className: "w-[110px]",
    render: (row) => (
      <span className="rounded border border-slate-200 bg-slate-50 px-1.5 py-0.5 text-xs text-slate-600">
        {row.protocol}
      </span>
    ),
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
    key: "health",
    header: "Health",
    sortable: true,
    className: "w-[110px]",
    render: (row) => <StatusBadge status={row.health} />,
  },
  {
    key: "path",
    header: "Path",
    sortable: true,
    className: "min-w-[220px]",
    render: (row) => (
      <span
        className="block max-w-[240px] truncate font-mono text-xs text-slate-500"
        title={row.path}
      >
        {row.path}
      </span>
    ),
  },
];

export default function StoragePage() {
  const [pools, setPools] = useState<StoragePool[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [typeFilter, setTypeFilter] = useState<TypeFilter>("all");
  const [query, setQuery] = useState("");

  const fetchPools = useCallback(async (): Promise<StoragePool[]> => {
    const res = (await api.getStorage()) as unknown as { data: StoragePool[] };
    return res.data ?? [];
  }, []);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await fetchPools();
      setPools(data);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to load storage pools");
    } finally {
      setLoading(false);
    }
  }, [fetchPools]);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const data = await fetchPools();
        if (active) setPools(data);
      } catch (e) {
        if (active) setError(e instanceof Error ? e.message : "Failed to load storage pools");
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [fetchPools]);

  const counts = useMemo(
    () => ({
      all: pools.length,
      zfs: pools.filter((p) => p.type === "zfs").length,
      nfs: pools.filter((p) => p.type === "nfs").length,
      iscsi: pools.filter((p) => p.type === "iscsi").length,
      lvm: pools.filter((p) => p.type === "lvm").length,
    }),
    [pools]
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return pools.filter((pool) => {
      const matchesType = typeFilter === "all" || pool.type === typeFilter;
      const matchesQuery =
        q.length === 0 ||
        pool.name.toLowerCase().includes(q) ||
        pool.path.toLowerCase().includes(q) ||
        pool.protocol.toLowerCase().includes(q);
      return matchesType && matchesQuery;
    });
  }, [pools, typeFilter, query]);

  const totalCapacity = pools.reduce((sum, p) => sum + p.capacityGiB, 0);
  const totalUsed = pools.reduce((sum, p) => sum + p.usedGiB, 0);
  const totalFree = pools.reduce((sum, p) => sum + p.freeGiB, 0);
  const usedPct = totalCapacity > 0 ? Math.round((totalUsed / totalCapacity) * 100) : 0;
  const warnings = pools.filter((p) => p.health === "warning").length;
  const critical = pools.filter((p) => p.health === "critical").length;
  const rows = pools as unknown as PoolRow[];

  if (loading && pools.length === 0) {
    return (
      <AppShell>
        <LoadingState text="Loading storage pools..." />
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
        title="Storage"
        subtitle="Block, file, and shared storage pools across the virtualization fabric"
        breadcrumbs={[{ label: "Infrastructure" }, { label: "Storage" }]}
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
          label="Total Capacity"
          value={formatGiB(totalCapacity)}
          sub={`${pools.length} storage pools`}
          icon={<Database className="h-4 w-4" />}
        />
        <MetricCard
          label="Provisioned"
          value={formatGiB(totalUsed)}
          sub={`${usedPct}% of total capacity`}
          icon={<HardDrive className="h-4 w-4" />}
        />
        <MetricCard
          label="Available"
          value={formatGiB(totalFree)}
          sub="free across all pools"
          icon={<CheckCircle2 className="h-4 w-4" />}
        />
        <MetricCard
          label="Pools Needing Attention"
          value={warnings + critical}
          sub={`${warnings} warning · ${critical} critical`}
          icon={
            warnings + critical > 0 ? (
              <AlertTriangle className="h-4 w-4" />
            ) : (
              <CheckCircle2 className="h-4 w-4" />
            )
          }
        />
      </div>

      <div className="mb-3 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex items-center gap-2">
          <h2 className="text-sm font-semibold text-slate-700">Storage Pools</h2>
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
              placeholder="Search pools, paths, protocols..."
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

      {pools.length === 0 ? (
        <div className="rounded-lg border bg-white shadow-sm">
          <EmptyState
            icon={HardDrive}
            title="No storage pools configured"
            description="Attach a ZFS, NFS, iSCSI, or LVM pool to provision virtual machine disks."
            action={
              <button
                onClick={() => setPools(mockStorage)}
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
            title="No matching storage pools"
            description="Try a different search term or storage type."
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
          emptyMessage="No storage pools found"
        />
      )}
    </AppShell>
  );
}