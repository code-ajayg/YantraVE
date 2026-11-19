"use client";

import { useState, useEffect, useCallback } from "react";
import { api } from "@/lib/api";
import type { DashboardMetrics, VM, Alert, Task } from "@/lib/types";
import { PageHeader } from "@/components/ui/PageHeader";
import { MetricCard } from "@/components/ui/MetricCard";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { ResourceBar } from "@/components/ui/ResourceBar";
import { DataTable, type Column } from "@/components/ui/DataTable";
import { LoadingState, ErrorState } from "@/components/ui/States";
import {
  Server, Cpu, MemoryStick, HardDrive, CircleCheck,
  Activity,
} from "lucide-react";
import Link from "next/link";

export function DashboardContent() {
  const [metrics, setMetrics] = useState<DashboardMetrics | null>(null);
  const [vms, setVMs] = useState<VM[]>([]);
  const [alerts, setAlerts] = useState<Alert[]>([]);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [m, v, a, t] = await Promise.all([
        api.getDashboardMetrics(),
        api.getVMs(),
        api.getAlerts(),
        api.getTasks(),
      ]);
      setMetrics(m);
      setVMs(v.data.slice(0, 5));
      setAlerts(a.data.slice(0, 5));
      setTasks(t.data.slice(0, 5));
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to load dashboard");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    (async () => {
      setLoading(true);
      setError(null);
      try {
        const [m, v, a, t] = await Promise.all([
          api.getDashboardMetrics(),
          api.getVMs(),
          api.getAlerts(),
          api.getTasks(),
        ]);
        if (!active) return;
        setMetrics(m);
        setVMs(v.data.slice(0, 5));
        setAlerts(a.data.slice(0, 5));
        setTasks(t.data.slice(0, 5));
      } catch (e) {
        if (!active) return;
        setError(e instanceof Error ? e.message : "Failed to load dashboard");
      } finally {
        if (!active) return;
        setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  if (loading && !metrics) return <LoadingState text="Loading dashboard..." />;
  if (error) return <ErrorState message={error} retry={load} />;
  if (!metrics) return null;

  const vmColumns: Column<VM>[] = [
    { key: "name", header: "VM Name", sortable: true, render: (r) => <span className="font-medium text-slate-900">{r.name}</span> },
    { key: "state", header: "State", sortable: true, render: (r) => <StatusBadge status={r.state} /> },
    { key: "host", header: "Host", sortable: true },
    { key: "cluster", header: "Cluster", sortable: true },
    { key: "vcpus", header: "vCPU", sortable: true, className: "text-center" },
    { key: "memoryMiB", header: "RAM", sortable: true, render: (r) => `${r.memoryMiB} MiB` },
  ];

  return (
    <div>
      <PageHeader
        title="Dashboard"
        subtitle="Infrastructure overview and real-time metrics"
        actions={
          <button onClick={load} className="flex items-center gap-1.5 rounded-lg border bg-white px-3 py-1.5 text-sm font-medium text-slate-600 hover:bg-slate-50">
            <Activity className="h-4 w-4" /> Refresh
          </button>
        }
      />

      {/* KPI Cards */}
      <div className="mb-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <MetricCard
          label="Virtual Machines" value={metrics.totalVms}
          sub={`${metrics.runningVms} running · ${metrics.stoppedVms} stopped`}
          icon={<Server className="h-4 w-4" />}
        />
        <MetricCard
          label="Hypervisor Nodes" value={metrics.totalNodes}
          sub={`${metrics.onlineNodes} online · ${metrics.offlineNodes} offline`}
          icon={<Cpu className="h-4 w-4" />}
        />
        <MetricCard
          label="CPU Utilization" value={`${metrics.cpuUtilPct}%`}
          sub="Across all clusters"
          icon={<Activity className="h-4 w-4" />}
        />
        <MetricCard
          label="Memory Utilization" value={`${metrics.memUtilPct}%`}
          sub="Across all clusters"
          icon={<MemoryStick className="h-4 w-4" />}
        />
      </div>

      {/* Resource Bars + Storage */}
      <div className="mb-6 grid gap-4 lg:grid-cols-3">
        <div className="rounded-lg border bg-white p-4 shadow-sm lg:col-span-2">
          <h3 className="mb-3 text-sm font-semibold text-slate-700">Resource Utilization</h3>
          <div className="grid gap-4 sm:grid-cols-3">
            <ResourceBar label="CPU" value={metrics.cpuUtilPct} color="blue" />
            <ResourceBar label="Memory" value={metrics.memUtilPct} color="green" />
            <ResourceBar label="Storage" value={Math.round((metrics.storageProvisionedGiB - metrics.storageAvailableGiB) / metrics.storageProvisionedGiB * 100)} color="amber" />
          </div>
          <div className="mt-4 grid gap-4 border-t pt-4 sm:grid-cols-2">
            <div className="flex items-center gap-3">
              <HardDrive className="h-8 w-8 text-slate-300" />
              <div>
                <div className="text-xs text-slate-500">Provisioned</div>
                <div className="text-lg font-semibold text-slate-900">{(metrics.storageProvisionedGiB / 1024).toFixed(1)} TB</div>
              </div>
            </div>
            <div className="flex items-center gap-3">
              <CircleCheck className="h-8 w-8 text-green-400" />
              <div>
                <div className="text-xs text-slate-500">Available</div>
                <div className="text-lg font-semibold text-slate-900">{(metrics.storageAvailableGiB / 1024).toFixed(1)} TB</div>
              </div>
            </div>
          </div>
        </div>

        <div className="rounded-lg border bg-white p-4 shadow-sm">
          <h3 className="mb-3 text-sm font-semibold text-slate-700">Cluster Health</h3>
          <div className="flex items-center gap-3">
            <StatusBadge status={metrics.clusterHealth} size="md" />
          </div>
          <div className="mt-4 space-y-2">
            <div className="flex justify-between text-sm"><span className="text-slate-500">Active Alerts</span><span className="font-medium text-slate-900">{metrics.activeAlerts}</span></div>
            <div className="flex justify-between text-sm"><span className="text-red-500">Critical</span><span className="font-medium text-red-600">{metrics.criticalAlerts}</span></div>
            <div className="flex justify-between text-sm"><span className="text-amber-500">Warning</span><span className="font-medium text-amber-600">{metrics.warningAlerts}</span></div>
          </div>
        </div>
      </div>

      {/* Bottom row: VMs table + Alerts + Tasks */}
      <div className="grid gap-4 lg:grid-cols-3">
        <div className="lg:col-span-2">
          <div className="mb-3 flex items-center justify-between">
            <h3 className="text-sm font-semibold text-slate-700">Recent Virtual Machines</h3>
            <Link href="/vms" className="text-xs font-medium text-blue-600 hover:text-blue-700">View all →</Link>
          </div>
          <DataTable columns={vmColumns} data={vms} pageSize={5} />
        </div>

        <div>
          <div className="mb-3 flex items-center justify-between">
            <h3 className="text-sm font-semibold text-slate-700">Active Alerts</h3>
            <Link href="/alerts" className="text-xs font-medium text-blue-600 hover:text-blue-700">View all →</Link>
          </div>
          <div className="space-y-2">
            {alerts.length === 0 ? (
              <div className="rounded-lg border bg-white p-4 text-center text-sm text-slate-400">No active alerts</div>
            ) : alerts.map((alert) => (
              <div key={alert.id} className="rounded-lg border bg-white p-3 shadow-sm">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <StatusBadge status={alert.severity} />
                    <span className="text-xs font-medium text-slate-700">{alert.title}</span>
                  </div>
                </div>
                <p className="mt-1 text-xs text-slate-400">{alert.source} · {alert.message.slice(0, 60)}...</p>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Recent Tasks */}
      <div className="mt-6">
        <div className="mb-3 flex items-center justify-between">
          <h3 className="text-sm font-semibold text-slate-700">Recent Tasks</h3>
          <Link href="/tasks" className="text-xs font-medium text-blue-600 hover:text-blue-700">View all →</Link>
        </div>
        <div className="overflow-hidden rounded-lg border bg-white shadow-sm">
          <table className="w-full text-sm">
            <thead><tr className="border-b bg-slate-50/80">
              <th className="px-4 py-3 text-left text-xs font-semibold uppercase text-slate-500">Task</th>
              <th className="px-4 py-3 text-left text-xs font-semibold uppercase text-slate-500">Target</th>
              <th className="px-4 py-3 text-left text-xs font-semibold uppercase text-slate-500">State</th>
              <th className="px-4 py-3 text-left text-xs font-semibold uppercase text-slate-500">Duration</th>
              <th className="px-4 py-3 text-left text-xs font-semibold uppercase text-slate-500">User</th>
            </tr></thead>
            <tbody className="divide-y divide-slate-100">
              {tasks.map((t) => (
                <tr key={t.id} className="hover:bg-slate-50/60">
                  <td className="px-4 py-3 font-medium text-slate-900">{t.type}</td>
                  <td className="px-4 py-3 text-slate-600">{t.target}</td>
                  <td className="px-4 py-3"><StatusBadge status={t.state} /></td>
                  <td className="px-4 py-3 text-slate-500">{t.duration}</td>
                  <td className="px-4 py-3 text-slate-500">{t.user}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}