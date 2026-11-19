"use client";

import { useMemo, useState } from "react";
import { AppShell } from "@/components/layout/AppShell";
import { PageHeader } from "@/components/ui/PageHeader";
import { MetricCard } from "@/components/ui/MetricCard";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { DataTable, type Column } from "@/components/ui/DataTable";
import { EmptyState, LoadingState, ErrorState } from "@/components/ui/States";
import { Card, FilterChip, ProgressBar, SearchInput } from "@/components/ui/Primitives";
import { api } from "@/lib/api";
import type { Task, TaskState } from "@/lib/types";
import { useAsyncData } from "@/lib/use-async-data";
import { formatDateTime } from "@/lib/utils";
import {
  ClipboardList, RefreshCw, CircleCheck, CircleX, Clock, Loader2, Play,
} from "lucide-react";

type StateFilter = "all" | TaskState;
const STATES: StateFilter[] = ["all", "running", "queued", "completed", "failed", "cancelled"];

const PROGRESS_COLOR: Record<TaskState, "blue" | "green" | "amber" | "red" | "slate"> = {
  running: "blue",
  queued: "slate",
  completed: "green",
  failed: "red",
  cancelled: "slate",
};

export function TasksContent() {
  const [tasks, setTasks] = useState<Task[]>([]);
  const { loading, error, reload } = useAsyncData(() => api.getTasks().then((r) => r.data), "tasks", setTasks);
  const [state, setState] = useState<StateFilter>("all");
  const [query, setQuery] = useState("");

  const counts = useMemo(() => {
    const base: Record<StateFilter, number> = {
      all: tasks.length,
      running: 0,
      queued: 0,
      completed: 0,
      failed: 0,
      cancelled: 0,
    };
    for (const t of tasks) base[t.state] += 1;
    return base;
  }, [tasks]);

  const filtered = useMemo(() => {
    return tasks.filter((t) => {
      if (state !== "all" && t.state !== state) return false;
      if (query) {
        const q = query.toLowerCase();
        if (
          !t.type.toLowerCase().includes(q) &&
          !t.target.toLowerCase().includes(q) &&
          !t.user.toLowerCase().includes(q)
        ) {
          return false;
        }
      }
      return true;
    });
  }, [tasks, state, query]);

  function cancelTask(id: string) {
    setTasks((prev) => prev.map((t) => (t.id === id ? { ...t, state: "cancelled", completedAt: new Date().toISOString() } : t)));
  }

  if (loading && tasks.length === 0) {
    return (
      <AppShell>
        <LoadingState text="Loading tasks..." />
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

  const columns: Column<Task>[] = [
    {
      key: "type",
      header: "Task",
      sortable: true,
      render: (t) => (
        <div>
          <div className="font-medium text-slate-900">{t.type}</div>
          <div className="font-mono text-[11px] text-slate-400">{t.id}</div>
        </div>
      ),
    },
    { key: "target", header: "Target", sortable: true, render: (t) => <span className="text-slate-700">{t.target}</span> },
    { key: "state", header: "State", sortable: true, className: "w-32", render: (t) => <StatusBadge status={t.state} /> },
    {
      key: "progress",
      header: "Progress",
      sortable: true,
      className: "w-44",
      render: (t) => (
        <div>
          <div className="mb-1 flex justify-between text-[11px]">
            <span className="text-slate-500">{t.progress}%</span>
            <span className="text-slate-400">{t.state === "running" ? "in flight" : t.duration}</span>
          </div>
          <ProgressBar value={t.progress} color={PROGRESS_COLOR[t.state]} />
        </div>
      ),
    },
    { key: "startedAt", header: "Started", sortable: true, render: (t) => <span className="text-xs text-slate-500">{formatDateTime(t.startedAt)}</span> },
    { key: "duration", header: "Duration", sortable: true, render: (t) => <span className="text-xs text-slate-500">{t.duration}</span> },
    { key: "user", header: "User", sortable: true, render: (t) => <span className="text-xs text-slate-500">{t.user}</span> },
    {
      key: "actions",
      header: "",
      className: "w-24 text-right",
      render: (t) =>
        t.state === "running" || t.state === "queued" ? (
          <button
            onClick={() => cancelTask(t.id)}
            className="inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-xs font-medium text-slate-600 transition hover:border-red-200 hover:bg-red-50 hover:text-red-600"
          >
            <CircleX className="h-3.5 w-3.5" /> Cancel
          </button>
        ) : (
          <span className="text-xs text-slate-300">—</span>
        ),
    },
  ];

  return (
    <AppShell>
      <PageHeader
        title="Tasks & Jobs"
        subtitle="Asynchronous operations across the platform with live progress"
        actions={
          <>
            <button
              onClick={reload}
              className="flex items-center gap-1.5 rounded-lg border bg-white px-3 py-1.5 text-sm font-medium text-slate-600 hover:bg-slate-50"
            >
              <RefreshCw className="h-4 w-4" /> Refresh
            </button>
            <span className="flex items-center gap-1.5 rounded-lg border border-green-200 bg-green-50 px-3 py-1.5 text-xs font-medium text-green-700">
              <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-green-500" /> Live
            </span>
          </>
        }
      />

      <div className="mb-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <MetricCard label="Running" value={counts.running} sub="Currently executing" icon={<Loader2 className="h-4 w-4 text-blue-500" />} />
        <MetricCard label="Queued" value={counts.queued} sub="Waiting for capacity" icon={<Clock className="h-4 w-4 text-slate-400" />} />
        <MetricCard label="Completed" value={counts.completed} sub="Last 24 hours" icon={<CircleCheck className="h-4 w-4 text-green-500" />} />
        <MetricCard label="Failed" value={counts.failed} sub="Requires attention" icon={<CircleX className="h-4 w-4 text-red-500" />} />
      </div>

      <Card
        title="Job queue"
        subtitle={`${filtered.length} of ${tasks.length} tasks`}
        actions={<SearchInput value={query} onChange={setQuery} placeholder="Search tasks…" />}
        bodyClassName="p-0"
      >
        <div className="flex flex-wrap gap-2 border-b px-4 py-3">
          {STATES.map((s) => (
            <FilterChip key={s} active={state === s} onClick={() => setState(s)} count={counts[s]}>
              {s === "all" ? "All states" : s.charAt(0).toUpperCase() + s.slice(1)}
            </FilterChip>
          ))}
        </div>
        <div className="p-4">
          {tasks.length === 0 ? (
            <EmptyState
              icon={ClipboardList}
              title="No tasks yet"
              description="Operations such as VM lifecycle actions, migrations and backups will appear here."
            />
          ) : (
            <DataTable columns={columns} data={filtered} pageSize={8} emptyMessage="No tasks match the current filters" />
          )}
        </div>
      </Card>

      <div className="mt-4 grid gap-4 sm:grid-cols-3">
        <Card title="Throughput" subtitle="Completed per hour">
          <div className="flex items-baseline gap-2">
            <span className="text-2xl font-semibold text-slate-900">14</span>
            <span className="text-xs text-green-600">+18% vs. yesterday</span>
          </div>
          <p className="mt-1 text-xs text-slate-400">Average completion time 3m 42s</p>
        </Card>
        <Card title="Queue depth" subtitle="Pending work">
          <div className="flex items-baseline gap-2">
            <span className="text-2xl font-semibold text-slate-900">{counts.queued}</span>
            <span className="text-xs text-slate-500">tasks</span>
          </div>
          <p className="mt-1 text-xs text-slate-400">Worker pool: 8 of 8 active</p>
        </Card>
        <Card title="Success rate" subtitle="Rolling 7 days">
          <div className="flex items-baseline gap-2">
            <span className="text-2xl font-semibold text-slate-900">98.4%</span>
            <Play className="h-3.5 w-3.5 text-slate-300" />
          </div>
          <p className="mt-1 text-xs text-slate-400">1,284 tasks executed</p>
        </Card>
      </div>
    </AppShell>
  );
}

export default function TasksPage() {
  return <TasksContent />;
}