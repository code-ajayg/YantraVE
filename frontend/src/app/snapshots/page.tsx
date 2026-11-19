"use client";

import { useMemo, useState } from "react";
import { AppShell } from "@/components/layout/AppShell";
import { PageHeader } from "@/components/ui/PageHeader";
import { MetricCard } from "@/components/ui/MetricCard";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { DataTable, type Column } from "@/components/ui/DataTable";
import { EmptyState, LoadingState, ErrorState } from "@/components/ui/States";
import { Card, Field, Modal, Toggle, inputClass, selectClass } from "@/components/ui/Primitives";
import { ConfirmationDialog } from "@/components/ui/ConfirmationDialog";
import { mockSnapshots } from "@/lib/mock-data";
import { api } from "@/lib/api";
import type { Snapshot, VM } from "@/lib/types";
import { delay, useAsyncData } from "@/lib/use-async-data";
import { formatDateTime, formatGiB } from "@/lib/utils";
import { Camera, Plus, RotateCcw, Trash2, HardDrive, Server, CheckCircle2 } from "lucide-react";

export function SnapshotsContent() {
  const [snapshots, setSnapshots] = useState<Snapshot[]>([]);
  const [vms, setVms] = useState<VM[]>([]);
  const { loading, error, reload } = useAsyncData(loadAllSnapshots, "snapshots", setSnapshots);
  const [showCreate, setShowCreate] = useState(false);
  const [restoreTarget, setRestoreTarget] = useState<Snapshot | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Snapshot | null>(null);
  const [banner, setBanner] = useState<string | null>(null);
  const [form, setForm] = useState({ vmId: "", name: "", description: "", memoryIncluded: true });

  async function loadAllSnapshots() {
    const demo = await api.isDemo();
    if (demo) {
      return mockSnapshots;
    }
    const { data: vms } = await api.getVMs();
    const all: Snapshot[] = [];
    for (const vm of vms) {
      try {
        const list = await api.getSnapshots(vm.id);
        all.push(...list);
      } catch {
        // continue with other VMs
      }
    }
    return all;
  }

  const stats = useMemo(() => {
    const size = snapshots.reduce((sum, s) => sum + s.sizeGiB, 0);
    const vms = new Set(snapshots.map((s) => s.vmId)).size;
    return {
      total: snapshots.length,
      size,
      vms,
      creating: snapshots.filter((s) => s.state === "creating").length,
    };
  }, [snapshots]);

  async function openCreate() {
    try {
      const res = await api.getVMs();
      setVms(res.data);
    } catch {
      setVms([]);
    }
    const defaultVm = vms.find((v) => v.state === "running") ?? vms[0];
    setForm({
      vmId: defaultVm?.id ?? "",
      name: "",
      description: "",
      memoryIncluded: true,
    });
    setShowCreate(true);
  }

  async function createSnapshot() {
    if (!form.vmId || !form.name.trim()) return;
    try {
      await api.createSnapshot(form.vmId, form.name.trim());
      await reload();
      setShowCreate(false);
      setBanner(`Snapshot ${form.name.trim()} is being created.`);
    } catch (e) {
      setBanner(`Snapshot create failed: ${e instanceof Error ? e.message : String(e)}`);
    }
  }

  async function restoreSnapshot() {
    if (!restoreTarget) return;
    try {
      await api.restoreSnapshot(restoreTarget.vmId, restoreTarget.id);
      await reload();
      setRestoreTarget(null);
      setBanner(`Snapshot ${restoreTarget.name} restored.`);
    } catch (e) {
      setBanner(`Snapshot restore failed: ${e instanceof Error ? e.message : String(e)}`);
    }
  }

  async function deleteSnapshot() {
    if (!deleteTarget) return;
    try {
      await api.deleteSnapshot(deleteTarget.vmId, deleteTarget.id);
      await reload();
      setDeleteTarget(null);
      setBanner(`Snapshot ${deleteTarget.name} deleted.`);
    } catch (e) {
      setBanner(`Snapshot delete failed: ${e instanceof Error ? e.message : String(e)}`);
    }
  }

  if (loading && snapshots.length === 0) {
    return (
      <AppShell>
        <LoadingState text="Loading snapshots..." />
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

  const columns: Column<Snapshot>[] = [
    {
      key: "name",
      header: "Snapshot",
      sortable: true,
      render: (s) => (
        <div>
          <div className="font-medium text-slate-900">{s.name}</div>
          <div className="text-xs text-slate-400">{s.description}</div>
        </div>
      ),
    },
    { key: "vmName", header: "Virtual machine", sortable: true, render: (s) => <span className="text-slate-700">{s.vmName}</span> },
    { key: "sizeGiB", header: "Size", sortable: true, className: "w-24", render: (s) => <span className="text-slate-600">{formatGiB(s.sizeGiB)}</span> },
    { key: "createdAt", header: "Created", sortable: true, render: (s) => <span className="text-xs text-slate-500">{formatDateTime(s.createdAt)}</span> },
    { key: "createdBy", header: "Created by", sortable: true, render: (s) => <span className="text-xs text-slate-500">{s.createdBy}</span> },
    { key: "state", header: "State", sortable: true, className: "w-28", render: (s) => <StatusBadge status={s.state} /> },
    {
      key: "actions",
      header: "",
      className: "w-44 text-right",
      render: (s) => (
        <div className="flex justify-end gap-2">
          <button
            onClick={() => setRestoreTarget(s)}
            disabled={s.state !== "ready"}
            className="inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-xs font-medium text-slate-600 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
          >
            <RotateCcw className="h-3.5 w-3.5" /> Restore
          </button>
          <button
            onClick={() => setDeleteTarget(s)}
            className="inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-xs font-medium text-slate-500 transition hover:border-red-200 hover:bg-red-50 hover:text-red-600"
          >
            <Trash2 className="h-3.5 w-3.5" /> Delete
          </button>
        </div>
      ),
    },
  ];

  return (
    <AppShell>
      <PageHeader
        title="Snapshots"
        subtitle="Point-in-time checkpoints for virtual machine rollback"
        actions={
          <button
            onClick={openCreate}
            className="flex items-center gap-1.5 rounded-lg bg-blue-600 px-3 py-1.5 text-sm font-medium text-white transition hover:bg-blue-700"
          >
            <Plus className="h-4 w-4" /> Create snapshot
          </button>
        }
      />

      {banner && (
        <div className="mb-4 flex items-center gap-2 rounded-lg border border-blue-200 bg-blue-50 px-4 py-2.5 text-sm text-blue-700">
          <CheckCircle2 className="h-4 w-4" /> {banner}
          <button onClick={() => setBanner(null)} className="ml-auto text-xs font-medium text-blue-600 hover:text-blue-800">Dismiss</button>
        </div>
      )}

      <div className="mb-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <MetricCard label="Snapshots" value={stats.total} sub={`${stats.creating} in progress`} icon={<Camera className="h-4 w-4" />} />
        <MetricCard label="Total size" value={formatGiB(stats.size)} sub="Deduplicated storage" icon={<HardDrive className="h-4 w-4" />} />
        <MetricCard label="VMs protected" value={stats.vms} sub="With at least one snapshot" icon={<Server className="h-4 w-4" />} />
        <MetricCard label="Retention" value="7 days" sub="Automatic cleanup policy" icon={<RotateCcw className="h-4 w-4" />} />
      </div>

      <Card title="Snapshot inventory" subtitle={`${snapshots.length} snapshots`} bodyClassName="p-0">
        <div className="p-4">
          {snapshots.length === 0 ? (
            <EmptyState icon={Camera} title="No snapshots" description="Create a snapshot to protect a virtual machine before risky changes." />
          ) : (
            <DataTable columns={columns} data={snapshots} pageSize={8} emptyMessage="No snapshots found" />
          )}
        </div>
      </Card>

      <Modal
        open={showCreate}
        title="Create snapshot"
        description="Capture a consistent point-in-time image"
        onClose={() => setShowCreate(false)}
        footer={
          <>
            <button onClick={() => setShowCreate(false)} className="rounded-lg border px-4 py-2 text-sm font-medium hover:bg-slate-50">Cancel</button>
            <button onClick={createSnapshot} className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700">Create snapshot</button>
          </>
        }
      >
        <div className="space-y-4">
          <Field label="Virtual machine">
            <select className={selectClass} value={form.vmId} onChange={(e) => setForm({ ...form, vmId: e.target.value })}>
              {vms.map((vm) => (
                <option key={vm.id} value={vm.id}>{vm.name} · {vm.state}</option>
              ))}
            </select>
          </Field>
          <Field label="Snapshot name">
            <input className={inputClass} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="pre-upgrade-2026-11-13" />
          </Field>
          <Field label="Description" hint="Optional context for future operators">
            <input className={inputClass} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} placeholder="Rollback point before kernel upgrade" />
          </Field>
          <div className="rounded-lg border bg-slate-50/60 p-3">
            <Toggle
              checked={form.memoryIncluded}
              onChange={(v) => setForm({ ...form, memoryIncluded: v })}
              label="Include memory state"
              description="Required for consistent snapshots of running workloads"
            />
          </div>
        </div>
      </Modal>

      <ConfirmationDialog
        open={restoreTarget !== null}
        title="Restore snapshot"
        message={`Restore ${restoreTarget?.vmName ?? "this VM"} to ${restoreTarget?.name ?? "this snapshot"}? The VM will be restarted and current disk state will be replaced.`}
        confirmLabel="Restore snapshot"
        onConfirm={restoreSnapshot}
        onCancel={() => setRestoreTarget(null)}
      />

      <ConfirmationDialog
        open={deleteTarget !== null}
        title="Delete snapshot"
        message={`Permanently delete ${deleteTarget?.name ?? "this snapshot"}? This cannot be undone.`}
        confirmLabel="Delete snapshot"
        variant="danger"
        onConfirm={deleteSnapshot}
        onCancel={() => setDeleteTarget(null)}
      />
    </AppShell>
  );
}

export default function SnapshotsPage() {
  return <SnapshotsContent />;
}