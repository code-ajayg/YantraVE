"use client";

import { useMemo, useState } from "react";
import { AppShell } from "@/components/layout/AppShell";
import { PageHeader } from "@/components/ui/PageHeader";
import { MetricCard } from "@/components/ui/MetricCard";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { ResourceBar } from "@/components/ui/ResourceBar";
import { DataTable, type Column } from "@/components/ui/DataTable";
import { EmptyState, LoadingState, ErrorState } from "@/components/ui/States";
import { Card, Field, SoftBadge, Toggle, inputClass, selectClass } from "@/components/ui/Primitives";
import { ConfirmationDialog } from "@/components/ui/ConfirmationDialog";
import { mockBackups } from "@/lib/mock-data";
import type { Backup } from "@/lib/types";
import { delay, useAsyncData } from "@/lib/use-async-data";
import { formatDateTime, formatGiB } from "@/lib/utils";
import {
  Database, Plus, RotateCcw, HardDrive, CalendarClock, CloudUpload, CheckCircle2,
} from "lucide-react";

const TYPE_TONE = { full: "purple", incremental: "blue", snapshot: "amber" } as const;

export function BackupContent() {
  const [backups, setBackups] = useState<Backup[]>([]);
  const { loading, error, reload } = useAsyncData(() => delay(mockBackups), "backups", setBackups);
  const [restoreTarget, setRestoreTarget] = useState<Backup | null>(null);
  const [banner, setBanner] = useState<string | null>(null);
  const [schedule, setSchedule] = useState({
    enabled: true,
    cron: "0 2 * * *",
    timezone: "UTC",
    retention: 14,
    target: "All VMs",
    destination: "s3://yantra-backups",
  });

  const stats = useMemo(() => {
    const completed = backups.filter((b) => b.state === "completed").length;
    const failed = backups.filter((b) => b.state === "failed").length;
    const size = backups.reduce((sum, b) => sum + b.sizeGiB, 0);
    return {
      last: backups[0]?.startedAt ?? null,
      completed,
      failed,
      size,
      success: backups.length === 0 ? 100 : Math.round((completed / backups.length) * 100),
    };
  }, [backups]);

  function backupNow() {
    const backup: Backup = {
      id: `bk-${Date.now()}`,
      name: `manual-${new Date().toISOString().slice(0, 16).replace("T", "-")}`,
      target: schedule.target,
      type: "incremental",
      state: "running",
      sizeGiB: 0,
      startedAt: new Date().toISOString(),
      duration: "—",
      location: schedule.destination,
      retentionDays: schedule.retention,
    };
    setBackups((prev) => [backup, ...prev]);
    setBanner("Manual backup started. Progress will appear in the job queue.");
  }

  function restoreBackup() {
    if (!restoreTarget) return;
    setBanner(`Restore of ${restoreTarget.name} queued for ${restoreTarget.target}.`);
    setRestoreTarget(null);
  }

  if (loading && backups.length === 0) {
    return (
      <AppShell>
        <LoadingState text="Loading backups..." />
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

  const columns: Column<Backup>[] = [
    {
      key: "name",
      header: "Backup",
      sortable: true,
      render: (b) => (
        <div>
          <div className="font-medium text-slate-900">{b.name}</div>
          <div className="text-xs text-slate-400">{b.location}</div>
        </div>
      ),
    },
    { key: "target", header: "Target", sortable: true, render: (b) => <span className="text-slate-600">{b.target}</span> },
    { key: "type", header: "Type", sortable: true, className: "w-28", render: (b) => <SoftBadge tone={TYPE_TONE[b.type]}>{b.type}</SoftBadge> },
    { key: "state", header: "State", sortable: true, className: "w-28", render: (b) => <StatusBadge status={b.state} /> },
    { key: "sizeGiB", header: "Size", sortable: true, className: "w-24", render: (b) => <span className="text-slate-600">{b.sizeGiB > 0 ? formatGiB(b.sizeGiB) : "—"}</span> },
    { key: "startedAt", header: "Started", sortable: true, render: (b) => <span className="text-xs text-slate-500">{formatDateTime(b.startedAt)}</span> },
    { key: "duration", header: "Duration", sortable: true, render: (b) => <span className="text-xs text-slate-500">{b.duration}</span> },
    {
      key: "actions",
      header: "",
      className: "w-24 text-right",
      render: (b) => (
        <button
          onClick={() => setRestoreTarget(b)}
          disabled={b.state !== "completed"}
          className="inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-xs font-medium text-slate-600 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
        >
          <RotateCcw className="h-3.5 w-3.5" /> Restore
        </button>
      ),
    },
  ];

  return (
    <AppShell>
      <PageHeader
        title="Backup & Recovery"
        subtitle="Scheduled protection, restore points and repository health"
        actions={
          <button
            onClick={backupNow}
            className="flex items-center gap-1.5 rounded-lg bg-blue-600 px-3 py-1.5 text-sm font-medium text-white transition hover:bg-blue-700"
          >
            <Plus className="h-4 w-4" /> Backup now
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
        <MetricCard label="Last backup" value={stats.last ? formatDateTime(stats.last) : "—"} sub="Nightly schedule" icon={<CalendarClock className="h-4 w-4" />} />
        <MetricCard label="Success rate" value={`${stats.success}%`} sub={`${stats.completed} of ${backups.length} jobs`} icon={<CheckCircle2 className="h-4 w-4 text-green-500" />} />
        <MetricCard label="Protected data" value={formatGiB(stats.size)} sub="Across all restore points" icon={<Database className="h-4 w-4" />} />
        <MetricCard label="Failed jobs" value={stats.failed} sub="Requires retry" icon={<RotateCcw className="h-4 w-4 text-red-500" />} />
      </div>

      <div className="mb-6 grid gap-4 lg:grid-cols-3">
        <Card
          title="Backup schedule"
          subtitle="Nightly incremental policy"
          className="lg:col-span-2"
          actions={<CalendarClock className="h-4 w-4 text-slate-400" />}
        >
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Schedule (cron)">
              <input className={`${inputClass} font-mono text-xs`} value={schedule.cron} onChange={(e) => setSchedule({ ...schedule, cron: e.target.value })} />
            </Field>
            <Field label="Timezone">
              <select className={selectClass} value={schedule.timezone} onChange={(e) => setSchedule({ ...schedule, timezone: e.target.value })}>
                {["UTC", "Asia/Kolkata", "Europe/London", "America/New_York"].map((tz) => <option key={tz} value={tz}>{tz}</option>)}
              </select>
            </Field>
            <Field label="Retention (days)">
              <select className={selectClass} value={schedule.retention} onChange={(e) => setSchedule({ ...schedule, retention: Number(e.target.value) })}>
                {[7, 14, 30, 60, 90].map((d) => <option key={d} value={d}>{d} days</option>)}
              </select>
            </Field>
            <Field label="Destination">
              <input className={`${inputClass} font-mono text-xs`} value={schedule.destination} onChange={(e) => setSchedule({ ...schedule, destination: e.target.value })} />
            </Field>
          </div>
          <div className="mt-4 border-t pt-4">
            <Toggle
              checked={schedule.enabled}
              onChange={(v) => setSchedule({ ...schedule, enabled: v })}
              label="Schedule enabled"
              description="Runs automatically at 02:00 UTC every day"
            />
          </div>
        </Card>

        <Card title="Repository usage" subtitle="Backup target capacity" actions={<CloudUpload className="h-4 w-4 text-slate-400" />}>
          <div className="space-y-4">
            <ResourceBar label="Used" value={68} color="blue" />
            <div className="grid grid-cols-2 gap-3 text-sm">
              <div>
                <div className="text-xs text-slate-500">Capacity</div>
                <div className="font-semibold text-slate-900">2.0 TiB</div>
              </div>
              <div>
                <div className="text-xs text-slate-500">Free</div>
                <div className="font-semibold text-slate-900">640 GiB</div>
              </div>
              <div>
                <div className="text-xs text-slate-500">Restore points</div>
                <div className="font-semibold text-slate-900">{backups.length}</div>
              </div>
              <div>
                <div className="text-xs text-slate-500">Encryption</div>
                <div className="font-semibold text-green-600">AES-256</div>
              </div>
            </div>
            <div className="rounded-lg border bg-slate-50/60 p-3 text-xs text-slate-500">
              <div className="flex items-center gap-1.5 font-medium text-slate-700">
                <HardDrive className="h-3.5 w-3.5" /> Immutability
              </div>
              <p className="mt-1">Object lock enabled for 14 days. Restores require quorum approval.</p>
            </div>
          </div>
        </Card>
      </div>

      <Card title="Recent backups" subtitle={`${backups.length} restore points`} bodyClassName="p-0">
        <div className="p-4">
          {backups.length === 0 ? (
            <EmptyState icon={Database} title="No backups" description="Configure a schedule or run a manual backup." />
          ) : (
            <DataTable columns={columns} data={backups} pageSize={8} emptyMessage="No backups found" />
          )}
        </div>
      </Card>

      <ConfirmationDialog
        open={restoreTarget !== null}
        title="Restore backup"
        message={`Restore ${restoreTarget?.target ?? "this workload"} from ${restoreTarget?.name ?? "this backup"}? Current disk state will be overwritten.`}
        confirmLabel="Start restore"
        onConfirm={restoreBackup}
        onCancel={() => setRestoreTarget(null)}
      />
    </AppShell>
  );
}

export default function BackupPage() {
  return <BackupContent />;
}