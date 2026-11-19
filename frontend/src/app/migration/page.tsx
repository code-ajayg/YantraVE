"use client";

import { useEffect, useMemo, useState } from "react";
import { AppShell } from "@/components/layout/AppShell";
import { PageHeader } from "@/components/ui/PageHeader";
import { MetricCard } from "@/components/ui/MetricCard";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { DataTable, type Column } from "@/components/ui/DataTable";
import { EmptyState, LoadingState, ErrorState } from "@/components/ui/States";
import { Card, Field, ProgressBar, SoftBadge, selectClass } from "@/components/ui/Primitives";
import { mockMigrations, mockNodes, mockVMs } from "@/lib/mock-data";
import type { Migration } from "@/lib/types";
import { delay, useAsyncData } from "@/lib/use-async-data";
import { formatDateTime, formatGiB } from "@/lib/utils";
import {
  ArrowLeftRight, CheckCircle2, CircleX, Server, HardDrive, Activity, Play,
} from "lucide-react";

const MODE_TONE = { live: "blue", cold: "slate" } as const;

export function MigrationContent() {
  const [migrations, setMigrations] = useState<Migration[]>([]);
  const { loading, error, reload } = useAsyncData(() => delay(mockMigrations), "migrations", setMigrations);
  const [banner, setBanner] = useState<string | null>(null);
  const [form, setForm] = useState({ vmId: "", targetHost: "", mode: "live" as "live" | "cold" });

  useEffect(() => {
    const timer = setInterval(() => {
      setMigrations((prev) =>
        prev.map((m) => {
          if (m.state !== "running") return m;
          const progress = Math.min(100, m.progress + 5);
          if (progress >= 100) {
            return { ...m, progress: 100, transferredGiB: m.totalGiB, state: "completed", eta: "done" };
          }
          const transferred = Math.round((progress / 100) * m.totalGiB);
          return {
            ...m,
            progress,
            transferredGiB: transferred,
            eta: `~${Math.max(1, Math.ceil((100 - progress) / 8))} min`,
          };
        })
      );
    }, 2000);
    return () => clearInterval(timer);
  }, []);

  const running = migrations.filter((m) => m.state === "running");
  const history = migrations.filter((m) => m.state !== "running");

  const stats = useMemo(() => {
    const completed = migrations.filter((m) => m.state === "completed").length;
    const failed = migrations.filter((m) => m.state === "failed").length;
    const transferred = migrations.reduce((sum, m) => sum + m.transferredGiB, 0);
    return { running: running.length, completed, failed, transferred };
  }, [migrations, running.length]);

  const selectedVm = mockVMs.find((v) => v.id === form.vmId);
  const sourceHost = selectedVm?.host ?? "";
  const availableTargets = mockNodes.filter((n) => n.state === "online" && n.name !== sourceHost);

  function startMigration() {
    if (!selectedVm || !form.targetHost) return;
    const migration: Migration = {
      id: `mig-${migrations.length + 1}-${selectedVm.name}`,
      vmName: selectedVm.name,
      sourceHost,
      targetHost: form.targetHost,
      state: "running",
      progress: 0,
      mode: form.mode,
      startedAt: new Date().toISOString(),
      eta: "calculating",
      transferredGiB: 0,
      totalGiB: selectedVm.storageGiB,
    };
    setMigrations((prev) => [migration, ...prev]);
    setBanner(`${selectedVm.name} migration started from ${sourceHost} to ${form.targetHost}.`);
    setForm({ vmId: "", targetHost: "", mode: "live" });
  }

  function cancelMigration(id: string) {
    setMigrations((prev) => prev.map((m) => (m.id === id ? { ...m, state: "cancelled", eta: "—" } : m)));
    setBanner("Migration cancelled. Source workload remains in place.");
  }

  if (loading && migrations.length === 0) {
    return (
      <AppShell>
        <LoadingState text="Loading migrations..." />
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

  const historyColumns: Column<Migration>[] = [
    { key: "vmName", header: "Virtual machine", sortable: true, render: (m) => <span className="font-medium text-slate-800">{m.vmName}</span> },
    {
      key: "sourceHost",
      header: "Route",
      sortable: true,
      render: (m) => (
        <span className="inline-flex items-center gap-1.5 text-xs text-slate-600">
          <span className="font-mono">{m.sourceHost}</span>
          <ArrowLeftRight className="h-3 w-3 text-slate-400" />
          <span className="font-mono">{m.targetHost}</span>
        </span>
      ),
    },
    { key: "mode", header: "Mode", sortable: true, className: "w-24", render: (m) => <SoftBadge tone={MODE_TONE[m.mode]}>{m.mode}</SoftBadge> },
    { key: "state", header: "State", sortable: true, className: "w-28", render: (m) => <StatusBadge status={m.state} /> },
    { key: "startedAt", header: "Started", sortable: true, render: (m) => <span className="text-xs text-slate-500">{formatDateTime(m.startedAt)}</span> },
    { key: "transferredGiB", header: "Transferred", sortable: true, render: (m) => <span className="text-xs text-slate-500">{formatGiB(m.transferredGiB)} / {formatGiB(m.totalGiB)}</span> },
  ];

  return (
    <AppShell>
      <PageHeader
        title="Migration"
        subtitle="Live and cold workload mobility across hypervisor hosts"
        actions={
          <button
            onClick={reload}
            className="flex items-center gap-1.5 rounded-lg border bg-white px-3 py-1.5 text-sm font-medium text-slate-600 hover:bg-slate-50"
          >
            <Activity className="h-4 w-4" /> Refresh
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
        <MetricCard label="Active migrations" value={stats.running} sub="In flight right now" icon={<ArrowLeftRight className="h-4 w-4" />} />
        <MetricCard label="Completed" value={stats.completed} sub="All time" icon={<CheckCircle2 className="h-4 w-4 text-green-500" />} />
        <MetricCard label="Failed" value={stats.failed} sub="Needs investigation" icon={<CircleX className="h-4 w-4 text-red-500" />} />
        <MetricCard label="Data transferred" value={formatGiB(stats.transferred)} sub="Cumulative movement" icon={<HardDrive className="h-4 w-4" />} />
      </div>

      <div className="mb-6 grid gap-4 lg:grid-cols-3">
        <Card
          title="Start migration"
          subtitle="Select a workload and destination host"
          className="lg:col-span-1"
          actions={<Play className="h-4 w-4 text-slate-400" />}
        >
          <div className="space-y-4">
            <Field label="Virtual machine">
              <select
                className={selectClass}
                value={form.vmId}
                onChange={(e) => setForm({ ...form, vmId: e.target.value, targetHost: "" })}
              >
                <option value="">Select a VM…</option>
                {mockVMs.filter((v) => v.state === "running").map((vm) => (
                  <option key={vm.id} value={vm.id}>{vm.name} · {vm.host}</option>
                ))}
              </select>
            </Field>
            <div className="rounded-lg border bg-slate-50/60 px-3 py-2 text-xs text-slate-500">
              <div className="flex justify-between py-0.5"><span>Source host</span><span className="font-mono text-slate-700">{sourceHost || "—"}</span></div>
              <div className="flex justify-between py-0.5"><span>Disk size</span><span className="font-medium text-slate-700">{selectedVm ? formatGiB(selectedVm.storageGiB) : "—"}</span></div>
            </div>
            <Field label="Target host">
              <select
                className={selectClass}
                value={form.targetHost}
                onChange={(e) => setForm({ ...form, targetHost: e.target.value })}
                disabled={!selectedVm}
              >
                <option value="">Select a target…</option>
                {availableTargets.map((n) => (
                  <option key={n.id} value={n.name}>{n.name} · {n.cluster}</option>
                ))}
              </select>
            </Field>
            <Field label="Migration mode">
              <select
                className={selectClass}
                value={form.mode}
                onChange={(e) => setForm({ ...form, mode: e.target.value as "live" | "cold" })}
              >
                <option value="live">Live (no downtime)</option>
                <option value="cold">Cold (powered off)</option>
              </select>
            </Field>
            <button
              onClick={startMigration}
              disabled={!selectedVm || !form.targetHost}
              className="flex w-full items-center justify-center gap-1.5 rounded-lg bg-blue-600 px-3 py-2 text-sm font-medium text-white transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <Play className="h-4 w-4" /> Start migration
            </button>
          </div>
        </Card>

        <Card
          title="Active migrations"
          subtitle={`${running.length} in progress`}
          className="lg:col-span-2"
          bodyClassName="p-0"
        >
          {running.length === 0 ? (
            <EmptyState
              icon={ArrowLeftRight}
              title="No active migrations"
              description="Start a migration to move a workload between hosts."
            />
          ) : (
            <div className="divide-y divide-slate-100">
              {running.map((m) => (
                <div key={m.id} className="px-4 py-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="font-medium text-slate-800">{m.vmName}</span>
                      <StatusBadge status={m.state} />
                      <SoftBadge tone={MODE_TONE[m.mode]}>{m.mode}</SoftBadge>
                    </div>
                    <button
                      onClick={() => cancelMigration(m.id)}
                      className="inline-flex items-center gap-1 rounded-lg border px-2 py-1 text-xs font-medium text-slate-500 transition hover:border-red-200 hover:bg-red-50 hover:text-red-600"
                    >
                      <CircleX className="h-3.5 w-3.5" /> Cancel
                    </button>
                  </div>
                  <div className="mt-2 flex items-center gap-2 text-xs text-slate-500">
                    <span className="font-mono">{m.sourceHost}</span>
                    <ArrowLeftRight className="h-3 w-3 text-slate-400" />
                    <span className="font-mono">{m.targetHost}</span>
                  </div>
                  <div className="mt-2 flex items-center gap-3">
                    <ProgressBar value={m.progress} color="blue" className="flex-1" />
                    <span className="w-10 text-right text-xs font-medium text-slate-700">{m.progress}%</span>
                  </div>
                  <div className="mt-1.5 flex justify-between text-[11px] text-slate-400">
                    <span>{formatGiB(m.transferredGiB)} of {formatGiB(m.totalGiB)}</span>
                    <span>ETA {m.eta}</span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>

      <Card title="Migration history" subtitle={`${history.length} completed or terminated`} bodyClassName="p-0">
        <div className="p-4">
          {history.length === 0 ? (
            <EmptyState icon={Server} title="No migration history" description="Completed migrations will be listed here." />
          ) : (
            <DataTable columns={historyColumns} data={history} pageSize={8} emptyMessage="No migrations recorded" />
          )}
        </div>
      </Card>
    </AppShell>
  );
}

export default function MigrationPage() {
  return <MigrationContent />;
}