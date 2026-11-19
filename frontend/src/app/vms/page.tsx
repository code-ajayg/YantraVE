"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { AppShell } from "@/components/layout/AppShell";
import { PageHeader } from "@/components/ui/PageHeader";
import { MetricCard } from "@/components/ui/MetricCard";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { DataTable, type Column } from "@/components/ui/DataTable";
import { ResourceBar } from "@/components/ui/ResourceBar";
import { ConfirmationDialog } from "@/components/ui/ConfirmationDialog";
import { EmptyState, LoadingState, ErrorState } from "@/components/ui/States";
import { api } from "@/lib/api";
import type { VM, VMState } from "@/lib/types";
import { cn } from "@/lib/utils";
import {
  Activity, ChevronDown, Cpu, ExternalLink, HardDrive, Loader2, MemoryStick,
  Monitor, Play, Plus, RefreshCw, RotateCcw, Search, Server, Square, Terminal,
  Trash2, X,
} from "lucide-react";

type VMAction = "start" | "stop" | "reboot" | "delete";

const STATE_OPTIONS: { value: "all" | VMState; label: string }[] = [
  { value: "all", label: "All states" },
  { value: "running", label: "Running" },
  { value: "stopped", label: "Stopped" },
  { value: "paused", label: "Paused" },
  { value: "creating", label: "Creating" },
  { value: "error", label: "Error" },
  { value: "definition-only", label: "Definition only" },
];

const STATE_AFTER: Record<Exclude<VMAction, "delete">, VMState> = {
  start: "running",
  stop: "stopped",
  reboot: "running",
};

const DELETE_COPY = {
  title: "Delete virtual machine",
  confirm: "Delete VM",
  message: (vm: VM) =>
    `This will permanently delete "${vm.name}" and all of its disks. This action cannot be undone.`,
};

const EMPTY_FORM = {
  name: "",
  vcpus: 2,
  memoryMiB: 2048,
  storageGiB: 40,
  iso_path: "",
  host: "",
  cluster: "",
  apply: false,
};

const inputClass =
  "w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-800 shadow-sm outline-none transition placeholder:text-slate-400 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20";
const labelClass = "mb-1.5 block text-xs font-medium text-slate-600";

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

function generateLibvirtXml(vm: {
  name: string; vcpus: number; memoryMiB: number; storageGiB: number;
  iso_path: string; apply: boolean;
}): string {
  const memoryKiB = vm.memoryMiB * 1024;
  const diskPath = `/opt/yantrave-debian/yantrave/vms/${vm.name}.img`;
  const isoSource = vm.iso_path
    ? `      <source file='${vm.iso_path}'/>\n`
    : "";
  const bootOrder = vm.iso_path ? " cdrom" : " hd";
  return `<domain type='kvm'>
  <name>${vm.name}</name>
  <memory unit='KiB'>${memoryKiB}</memory>
  <currentMemory unit='KiB'>${memoryKiB}</currentMemory>
  <vcpu placement='static'>${vm.vcpus}</vcpu>
  <os>
    <type arch='x86_64' machine='pc-q35-noble'>hvm</type>
    <boot dev='hd'/>
${isoSource ? `    <boot dev='cdrom'/>` : ""}
  </os>
  <features><acpi/><apic/></features>
  <cpu mode='host-passthrough' check='none'/>
  <clock offset='utc'/>
  <on_poweroff>destroy</on_poweroff>
  <on_reboot>restart</on_reboot>
  <on_crash>destroy</on_crash>
  <devices>
    <emulator>/usr/bin/qemu-system-x86_64</emulator>
    <disk type='file' device='disk'>
      <driver name='qemu' type='qcow2'/>
      <source file='${diskPath}'/>
      <target dev='vda' bus='virtio'/>
    </disk>
${isoSource ? `    <disk type='file' device='cdrom'>\n      <source file='${vm.iso_path}'/>\n      <target dev='sda' bus='sata'/>\n    </disk>\n` : ""}
    <interface type='network'>
      <source network='default'/>
      <model type='virtio'/>
    </interface>
    <serial type='pty'/>
    <console type='pty'/>
  </devices>
</domain>`;
}

function formatMemory(mib: number) {
  if (!Number.isFinite(mib) || mib <= 0) return "—";
  return mib >= 1024 ? `${(mib / 1024).toFixed(mib % 1024 === 0 ? 0 : 1)} GiB` : `${mib} MiB`;
}

function RowAction({
  label, icon: Icon, onClick, danger, disabled,
}: {
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  onClick: () => void;
  danger?: boolean;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      title={label}
      aria-label={label}
      disabled={disabled}
      onClick={(e) => {
        e.stopPropagation();
        onClick();
      }}
      className={cn(
        "rounded-md border border-transparent p-1.5 text-slate-400 transition",
        "hover:border-slate-200 hover:bg-white hover:text-slate-700",
        "disabled:cursor-not-allowed disabled:opacity-30 disabled:hover:border-transparent disabled:hover:bg-transparent",
        danger && "hover:border-red-200 hover:bg-red-50 hover:text-red-600"
      )}
    >
      <Icon className="h-3.5 w-3.5" />
    </button>
  );
}

export default function VMsPage() {
  return (
    <AppShell>
      <VMsContent />
    </AppShell>
  );
}

function VMsContent() {
  const router = useRouter();
  const [vms, setVms] = useState<VM[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [stateFilter, setStateFilter] = useState<"all" | VMState>("all");

  const [drawerId, setDrawerId] = useState<string | null>(null);
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [confirm, setConfirm] = useState<{ vm: VM; action: VMAction } | null>(null);

  const [createOpen, setCreateOpen] = useState(false);
  const [form, setForm] = useState(EMPTY_FORM);
  const [creating, setCreating] = useState(false);
  const [createError, setCreateError] = useState<string | null>(null);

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
        setError(null);
      })
      .catch((e: unknown) => {
        if (active) setError(e instanceof Error ? e.message : "Failed to load virtual machines");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [fetchVMs]);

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
      return matchesQuery && matchesState;
    });
  }, [vms, search, stateFilter]);

  const drawerVm = useMemo(
    () => vms.find((v) => v.id === drawerId) ?? null,
    [vms, drawerId]
  );

  const hostOptions = useMemo(
    () => Array.from(new Set([...vms.map((v) => v.host)])),
    [vms]
  );
  const clusterOptions = useMemo(
    () => Array.from(new Set([...vms.map((v) => v.cluster)])),
    [vms]
  );

  const counts = useMemo(
    () => ({
      total: vms.length,
      running: vms.filter((v) => v.state === "running").length,
      stopped: vms.filter((v) => v.state === "stopped").length,
      paused: vms.filter((v) => v.state === "paused").length,
    }),
    [vms]
  );

  const runAction = useCallback(async (vm: VM, action: VMAction) => {
    setBusyAction(`${vm.id}:${action}`);
    setActionError(null);
    try {
      if (action === "delete") {
        await api.deleteVM(vm.id);
        setVms((prev) => prev.filter((v) => v.id !== vm.id));
      } else {
        await api.vmAction(vm.id, action);
        setVms((prev) =>
          prev.map((v) => (v.id === vm.id ? { ...v, state: STATE_AFTER[action] } : v))
        );
      }
      setConfirm(null);
    } catch (e) {
      setActionError(e instanceof Error ? e.message : `Failed to ${action} ${vm.name}`);
    } finally {
      setBusyAction(null);
    }
  }, []);

  async function handleCreate(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!form.name.trim()) {
      setCreateError("VM name is required.");
      return;
    }
    if (!Number.isFinite(form.vcpus) || form.vcpus < 1) {
      setCreateError("vCPU count must be at least 1.");
      return;
    }
    if (!Number.isFinite(form.memoryMiB) || form.memoryMiB < 512) {
      setCreateError("Memory must be at least 512 MiB.");
      return;
    }
    if (!Number.isFinite(form.storageGiB) || form.storageGiB < 1) {
      setCreateError("Storage must be at least 1 GiB.");
      return;
    }

    setCreating(true);
    setCreateError(null);
    try {
      const xml = generateLibvirtXml({
        name: form.name.trim(),
        vcpus: form.vcpus,
        memoryMiB: form.memoryMiB,
        storageGiB: form.storageGiB,
        iso_path: form.iso_path,
        apply: form.apply,
      });
      const created = await api.createVM({
        name: form.name.trim(),
        vcpus: form.vcpus,
        memoryMiB: form.memoryMiB,
        storageGiB: form.storageGiB,
        xml,
        apply: form.apply,
      });
      const nextVM: VM = form.apply ? { ...created, state: "running" } : created;
      if (form.apply) await api.vmAction(created.id, "start");
      setVms((prev) => [nextVM, ...prev]);
      setCreateOpen(false);
      setForm(EMPTY_FORM);
      setDrawerId(created.id);
    } catch (err) {
      setCreateError(err instanceof Error ? err.message : "Failed to create virtual machine");
    } finally {
      setCreating(false);
    }
  }

  const columns: Column<VM>[] = [
    {
      key: "name",
      header: "Name",
      sortable: true,
      render: (vm) => (
        <div className="flex items-center gap-2.5">
          <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-blue-50 text-blue-600">
            <Monitor className="h-3.5 w-3.5" />
          </span>
          <div className="min-w-0">
            <Link
              href={`/vms/${vm.id}`}
              onClick={(e) => e.stopPropagation()}
              className="block truncate font-medium text-slate-900 hover:text-blue-600"
            >
              {vm.name}
            </Link>
            <span className="block truncate font-mono text-[11px] text-slate-400">{vm.id}</span>
          </div>
        </div>
      ),
    },
    { key: "state", header: "State", sortable: true, render: (vm) => <StatusBadge status={vm.state} /> },
    {
      key: "host",
      header: "Host",
      sortable: true,
      render: (vm) => (
        <span className="inline-flex items-center gap-1.5 text-slate-600">
          <Server className="h-3.5 w-3.5 text-slate-400" />
          {vm.host}
        </span>
      ),
    },
    {
      key: "cluster",
      header: "Cluster",
      sortable: true,
      render: (vm) => (
        <span className="rounded-md bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-600">
          {vm.cluster}
        </span>
      ),
    },
    {
      key: "vcpus",
      header: "vCPU",
      sortable: true,
      className: "text-center",
      render: (vm) => <span className="font-medium text-slate-700">{vm.vcpus}</span>,
    },
    {
      key: "memoryMiB",
      header: "RAM",
      sortable: true,
      render: (vm) => <span className="text-slate-600">{formatMemory(vm.memoryMiB)}</span>,
    },
    {
      key: "storageGiB",
      header: "Storage",
      sortable: true,
      render: (vm) => <span className="text-slate-600">{vm.storageGiB} GiB</span>,
    },
    {
      key: "ipAddress",
      header: "IP",
      sortable: true,
      render: (vm) =>
        vm.ipAddress ? (
          <span className="font-mono text-xs text-slate-600">{vm.ipAddress}</span>
        ) : (
          <span className="text-xs text-slate-400">Unassigned</span>
        ),
    },
    { key: "os", header: "OS", sortable: true, render: (vm) => <span className="text-slate-600">{vm.os}</span> },
    {
      key: "lastActivity",
      header: "Last Activity",
      sortable: true,
      render: (vm) => (
        <time
          dateTime={vm.lastActivity}
          title={new Date(vm.lastActivity).toLocaleString()}
          suppressHydrationWarning
          className="whitespace-nowrap text-xs text-slate-500"
        >
          {formatRelative(vm.lastActivity)}
        </time>
      ),
    },
    {
      key: "actions",
      header: "Actions",
      className: "text-right",
      render: (vm) => {
        const busy = busyAction?.startsWith(`${vm.id}:`) ?? false;
        return (
          <div className="flex items-center justify-end gap-0.5">
            <RowAction
              label="Start"
              icon={Play}
              disabled={busy || vm.state === "running"}
              onClick={() => void runAction(vm, "start")}
            />
            <RowAction
              label="Stop"
              icon={Square}
              disabled={busy || (vm.state !== "running" && vm.state !== "paused")}
              onClick={() => void runAction(vm, "stop")}
            />
            <RowAction
              label="Reboot"
              icon={RotateCcw}
              disabled={busy || vm.state !== "running"}
              onClick={() => void runAction(vm, "reboot")}
            />
            <RowAction
              label="Details"
              icon={Activity}
              disabled={busy}
              onClick={() => setDrawerId(vm.id)}
            />
            <RowAction
              label="Delete"
              icon={Trash2}
              danger
              disabled={busy}
              onClick={() => setConfirm({ vm, action: "delete" })}
            />
          </div>
        );
      },
    },
  ];

  const hasFilters = search.trim().length > 0 || stateFilter !== "all";

  return (
    <div>
      <PageHeader
        title="Virtual Machines"
        subtitle="Provision, monitor and manage virtual machines across clusters"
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
            <button
              type="button"
              onClick={() => {
                setForm(EMPTY_FORM);
                setCreateError(null);
                setCreateOpen(true);
              }}
              className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-3.5 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-blue-700"
            >
              <Plus className="h-4 w-4" />
              Create VM
            </button>
          </>
        }
      />

      <div className="mb-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <MetricCard label="Total VMs" value={counts.total} sub="Across all clusters" icon={<Server className="h-4 w-4" />} />
        <MetricCard label="Running" value={counts.running} sub={`${counts.total > 0 ? Math.round((counts.running / counts.total) * 100) : 0}% of fleet`} icon={<Play className="h-4 w-4" />} />
        <MetricCard label="Stopped" value={counts.stopped} sub="Powered off" icon={<Square className="h-4 w-4" />} />
        <MetricCard label="Paused" value={counts.paused} sub="Suspended state" icon={<Activity className="h-4 w-4" />} />
      </div>

      {error ? (
        <div className="rounded-lg border bg-white shadow-sm">
          <ErrorState message={error} retry={load} />
        </div>
      ) : loading ? (
        <div className="rounded-lg border bg-white shadow-sm">
          <LoadingState text="Loading virtual machines..." />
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

            <div className="relative w-full sm:w-52">
              <select
                value={stateFilter}
                onChange={(e) => setStateFilter(e.target.value as "all" | VMState)}
                className={cn(inputClass, "appearance-none pr-8")}
              >
                {STATE_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>{opt.label}</option>
                ))}
              </select>
              <ChevronDown className="pointer-events-none absolute right-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            </div>

            {hasFilters && (
              <button
                type="button"
                onClick={() => {
                  setSearch("");
                  setStateFilter("all");
                }}
                className="inline-flex items-center justify-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-medium text-slate-500 transition hover:bg-slate-50"
              >
                <X className="h-3.5 w-3.5" />
                Clear filters
              </button>
            )}

            <span className="shrink-0 text-xs text-slate-400 sm:ml-auto">
              {filtered.length} of {vms.length} VMs
            </span>
          </div>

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
                action={
                  <button
                    type="button"
                    onClick={() => setCreateOpen(true)}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-3.5 py-2 text-sm font-semibold text-white shadow-sm hover:bg-blue-700"
                  >
                    <Plus className="h-4 w-4" /> Create VM
                  </button>
                }
              />
            </div>
          ) : filtered.length === 0 ? (
            <div className="rounded-lg border bg-white shadow-sm">
              <EmptyState
                icon={Search}
                title="No matching virtual machines"
                description="Try adjusting your search or state filter."
                action={
                  <button
                    type="button"
                    onClick={() => {
                      setSearch("");
                      setStateFilter("all");
                    }}
                    className="rounded-lg border px-3.5 py-2 text-sm font-medium text-slate-600 hover:bg-slate-50"
                  >
                    Clear filters
                  </button>
                }
              />
            </div>
          ) : (
            <DataTable
              columns={columns}
              data={filtered}
              pageSize={10}
              onRowClick={(vm) => router.push(`/vms/${vm.id}`)}
              emptyMessage="No virtual machines match the current filters"
            />
          )}
        </>
      )}

      {/* Detail drawer */}
      {drawerVm && (
        <div
          className="fixed inset-0 z-40 flex justify-end bg-black/40 backdrop-blur-sm"
          onClick={() => setDrawerId(null)}
        >
          <aside
            className="flex h-full w-full max-w-md flex-col overflow-y-auto bg-white shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="sticky top-0 z-10 flex items-start justify-between gap-3 border-b bg-white px-5 py-4">
              <div>
                <div className="flex items-center gap-2">
                  <h2 className="text-base font-semibold text-slate-900">{drawerVm.name}</h2>
                  <StatusBadge status={drawerVm.state} />
                </div>
                <p className="mt-0.5 font-mono text-xs text-slate-400">{drawerVm.id}</p>
              </div>
              <button
                type="button"
                onClick={() => setDrawerId(null)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
                aria-label="Close details"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="flex-1 space-y-5 px-5 py-4">
              <div>
                <h3 className="mb-2 text-xs font-semibold uppercase tracking-wider text-slate-400">Quick actions</h3>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    disabled={(busyAction?.startsWith(`${drawerVm.id}:`) ?? false) || drawerVm.state === "running"}
                    onClick={() => void runAction(drawerVm, "start")}
                    className="inline-flex items-center justify-center gap-1.5 rounded-lg border bg-white px-3 py-2 text-xs font-medium text-slate-600 shadow-sm transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    <Play className="h-3.5 w-3.5" /> Start
                  </button>
                  <button
                    type="button"
                    disabled={(busyAction?.startsWith(`${drawerVm.id}:`) ?? false) || (drawerVm.state !== "running" && drawerVm.state !== "paused")}
                    onClick={() => void runAction(drawerVm, "stop")}
                    className="inline-flex items-center justify-center gap-1.5 rounded-lg border bg-white px-3 py-2 text-xs font-medium text-slate-600 shadow-sm transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    <Square className="h-3.5 w-3.5" /> Stop
                  </button>
                  <button
                    type="button"
                    disabled={(busyAction?.startsWith(`${drawerVm.id}:`) ?? false) || drawerVm.state !== "running"}
                    onClick={() => void runAction(drawerVm, "reboot")}
                    className="inline-flex items-center justify-center gap-1.5 rounded-lg border bg-white px-3 py-2 text-xs font-medium text-slate-600 shadow-sm transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    <RotateCcw className="h-3.5 w-3.5" /> Reboot
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirm({ vm: drawerVm, action: "delete" })}
                    className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-red-200 bg-white px-3 py-2 text-xs font-medium text-red-600 shadow-sm transition hover:bg-red-50"
                  >
                    <Trash2 className="h-3.5 w-3.5" /> Delete
                  </button>
                </div>
              </div>

              <div>
                <h3 className="mb-2 text-xs font-semibold uppercase tracking-wider text-slate-400">Resource allocation</h3>
                <div className="space-y-3 rounded-lg border bg-slate-50/60 p-3">
                  <div className="grid grid-cols-2 gap-3">
                    <div className="flex items-center gap-2">
                      <Cpu className="h-4 w-4 text-slate-400" />
                      <div>
                        <div className="text-[11px] text-slate-500">vCPU</div>
                        <div className="text-sm font-medium text-slate-800">{drawerVm.vcpus}</div>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <MemoryStick className="h-4 w-4 text-slate-400" />
                      <div>
                        <div className="text-[11px] text-slate-500">Memory</div>
                        <div className="text-sm font-medium text-slate-800">{formatMemory(drawerVm.memoryMiB)}</div>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <HardDrive className="h-4 w-4 text-slate-400" />
                      <div>
                        <div className="text-[11px] text-slate-500">Storage</div>
                        <div className="text-sm font-medium text-slate-800">{drawerVm.storageGiB} GiB</div>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <Server className="h-4 w-4 text-slate-400" />
                      <div>
                        <div className="text-[11px] text-slate-500">Host</div>
                        <div className="text-sm font-medium text-slate-800">{drawerVm.host}</div>
                      </div>
                    </div>
                  </div>
                  <div className="border-t pt-3">
                    <ResourceBar
                      label="CPU allocation"
                      value={drawerVm.vcpus}
                      max={16}
                      unit=" vCPU"
                      color="blue"
                    />
                  </div>
                </div>
              </div>

              <div>
                <h3 className="mb-2 text-xs font-semibold uppercase tracking-wider text-slate-400">Configuration</h3>
                <dl className="space-y-2 rounded-lg border p-3 text-sm">
                  <div className="flex items-center justify-between gap-3">
                    <dt className="text-slate-500">Cluster</dt>
                    <dd className="font-medium text-slate-800">{drawerVm.cluster}</dd>
                  </div>
                  <div className="flex items-center justify-between gap-3">
                    <dt className="text-slate-500">IP address</dt>
                    <dd className="font-mono text-xs text-slate-800">{drawerVm.ipAddress ?? "Unassigned"}</dd>
                  </div>
                  <div className="flex items-center justify-between gap-3">
                    <dt className="text-slate-500">Operating system</dt>
                    <dd className="font-medium text-slate-800">{drawerVm.os}</dd>
                  </div>
                  <div className="flex items-center justify-between gap-3">
                    <dt className="text-slate-500">Uptime</dt>
                    <dd className="font-medium text-slate-800">{drawerVm.uptime}</dd>
                  </div>
                  <div className="flex items-center justify-between gap-3">
                    <dt className="text-slate-500">Last activity</dt>
                    <dd className="text-slate-800" suppressHydrationWarning>{formatRelative(drawerVm.lastActivity)}</dd>
                  </div>
                </dl>
              </div>
            </div>

            <div className="sticky bottom-0 flex items-center gap-2 border-t bg-white px-5 py-3">
              <Link
                href={`/vms/${drawerVm.id}`}
                className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-blue-600 px-3 py-2 text-sm font-semibold text-white shadow-sm hover:bg-blue-700"
              >
                Open full details <ExternalLink className="h-3.5 w-3.5" />
              </Link>
              <a
                href={`#console-${drawerVm.id}`}
                className="inline-flex items-center justify-center gap-1.5 rounded-lg border px-3 py-2 text-sm font-medium text-slate-600 hover:bg-slate-50"
              >
                <Terminal className="h-4 w-4" /> Console
              </a>
            </div>
          </aside>
        </div>
      )}

      {/* Create VM dialog */}
      {createOpen && (
        <div
          className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-black/40 p-4 backdrop-blur-sm sm:items-center"
          onClick={() => !creating && setCreateOpen(false)}
        >
          <div
            className="w-full max-w-xl rounded-xl bg-white shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <form onSubmit={handleCreate}>
              <div className="flex items-start justify-between border-b px-6 py-4">
                <div>
                  <h2 className="text-base font-semibold text-slate-900">Create virtual machine</h2>
                  <p className="mt-0.5 text-xs text-slate-500">Define the guest configuration before provisioning.</p>
                </div>
                <button
                  type="button"
                  onClick={() => !creating && setCreateOpen(false)}
                  className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
                  aria-label="Close dialog"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div className="grid gap-4 px-6 py-5 sm:grid-cols-2">
                <div className="sm:col-span-2">
                  <label className={labelClass} htmlFor="vm-name">Name</label>
                  <input
                    id="vm-name"
                    value={form.name}
                    onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
                    placeholder="e.g. web-prod-03"
                    className={inputClass}
                    autoFocus
                  />
                </div>

                <div>
                  <label className={labelClass} htmlFor="vm-vcpus">vCPU</label>
                  <input
                    id="vm-vcpus"
                    type="number"
                    min={1}
                    max={128}
                    value={Number.isFinite(form.vcpus) ? form.vcpus : ""}
                    onChange={(e) => setForm((f) => ({ ...f, vcpus: e.target.valueAsNumber }))}
                    className={inputClass}
                  />
                </div>

                <div>
                  <label className={labelClass} htmlFor="vm-memory">Memory (MiB)</label>
                  <input
                    id="vm-memory"
                    type="number"
                    min={512}
                    step={512}
                    value={Number.isFinite(form.memoryMiB) ? form.memoryMiB : ""}
                    onChange={(e) => setForm((f) => ({ ...f, memoryMiB: e.target.valueAsNumber }))}
                    className={inputClass}
                  />
                  <p className="mt-1 text-[11px] text-slate-400">{formatMemory(form.memoryMiB)}</p>
                </div>

                <div>
                  <label className={labelClass} htmlFor="vm-storage">Storage (GiB)</label>
                  <input
                    id="vm-storage"
                    type="number"
                    min={1}
                    value={Number.isFinite(form.storageGiB) ? form.storageGiB : ""}
                    onChange={(e) => setForm((f) => ({ ...f, storageGiB: e.target.valueAsNumber }))}
                    className={inputClass}
                  />
                </div>

                <div>
                  <label className={labelClass} htmlFor="vm-host">Host</label>
                  <div className="relative">
                    <select
                      id="vm-host"
                      value={form.host}
                      onChange={(e) => setForm((f) => ({ ...f, host: e.target.value }))}
                      className={cn(inputClass, "appearance-none pr-8")}
                    >
                      <option value="">Automatic placement</option>
                      {hostOptions.map((host) => (
                        <option key={host} value={host}>{host}</option>
                      ))}
                    </select>
                    <ChevronDown className="pointer-events-none absolute right-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  </div>
                </div>

                <div className="sm:col-span-2">
                  <label className={labelClass} htmlFor="vm-iso">Installation ISO path</label>
                  <input
                    id="vm-iso"
                    value={form.iso_path}
                    onChange={(e) => setForm((f) => ({ ...f, iso_path: e.target.value }))}
                    placeholder="/var/lib/libvirt/isos/ubuntu-22.04.iso"
                    className={cn(inputClass, "font-mono text-xs")}
                  />
                  <p className="mt-1 text-[11px] text-slate-400">Leave blank to create an empty disk without an installer.</p>
                </div>

                <div>
                  <label className={labelClass} htmlFor="vm-cluster">Cluster</label>
                  <div className="relative">
                    <select
                      id="vm-cluster"
                      value={form.cluster}
                      onChange={(e) => setForm((f) => ({ ...f, cluster: e.target.value }))}
                      className={cn(inputClass, "appearance-none pr-8")}
                    >
                      <option value="">Automatic</option>
                      {clusterOptions.map((cluster) => (
                        <option key={cluster} value={cluster}>{cluster}</option>
                      ))}
                    </select>
                    <ChevronDown className="pointer-events-none absolute right-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  </div>
                </div>

                <div className="flex items-end">
                  <label className="flex cursor-pointer items-start gap-2.5 rounded-lg border bg-slate-50/60 p-3 text-xs text-slate-600">
                    <input
                      type="checkbox"
                      checked={form.apply}
                      onChange={(e) => setForm((f) => ({ ...f, apply: e.target.checked }))}
                      className="mt-0.5 h-4 w-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                    />
                    <span>
                      <span className="block font-medium text-slate-700">Start after creation</span>
                      Power on the VM once provisioning completes.
                    </span>
                  </label>
                </div>

                {createError && (
                  <div className="sm:col-span-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
                    {createError}
                  </div>
                )}
              </div>

              <div className="flex items-center justify-end gap-2 border-t bg-slate-50/60 px-6 py-3">
                <button
                  type="button"
                  onClick={() => setCreateOpen(false)}
                  disabled={creating}
                  className="rounded-lg border bg-white px-4 py-2 text-sm font-medium text-slate-600 hover:bg-slate-50 disabled:opacity-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={creating}
                  className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white shadow-sm hover:bg-blue-700 disabled:opacity-60"
                >
                  {creating ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />}
                  {creating ? "Creating..." : "Create VM"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <ConfirmationDialog
        open={confirm !== null}
        title={confirm ? DELETE_COPY.title : ""}
        message={confirm ? DELETE_COPY.message(confirm.vm) : ""}
        confirmLabel={confirm ? DELETE_COPY.confirm : "Confirm"}
        variant={confirm ? "danger" : "default"}
        onCancel={() => setConfirm(null)}
        onConfirm={() => {
          if (!confirm) return;
          void runAction(confirm.vm, confirm.action);
        }}
      />
    </div>
  );
}