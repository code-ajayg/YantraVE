"use client";

import { useMemo, useState } from "react";
import { AppShell } from "@/components/layout/AppShell";
import { PageHeader } from "@/components/ui/PageHeader";
import { MetricCard } from "@/components/ui/MetricCard";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { DataTable, type Column } from "@/components/ui/DataTable";
import { EmptyState, LoadingState, ErrorState } from "@/components/ui/States";
import { Card, Field, ProgressBar, SoftBadge, Toggle, selectClass } from "@/components/ui/Primitives";
import { mockClusters, mockHaNodePriorities, mockHaPolicies } from "@/lib/mock-data";
import type { HaNodePriority, HaPolicy } from "@/lib/types";
import { delay, useAsyncData } from "@/lib/use-async-data";
import { formatDateTime } from "@/lib/utils";
import {
  ShieldCheck, ShieldAlert, HeartPulse, Server, CircleCheck, Clock, CheckCircle2,
} from "lucide-react";

const RESTART_POLICIES: HaPolicy["restartPolicy"][] = ["always", "never", "on-failure"];

export function HaContent() {
  const [policies, setPolicies] = useState<HaPolicy[]>([]);
  const { data, loading, error, reload } = useAsyncData(async () => {
    await delay(null, 220);
    return { policies: mockHaPolicies, priorities: mockHaNodePriorities };
  }, "ha", (result) => setPolicies(result.policies));
  const [banner, setBanner] = useState<string | null>(null);

  const priorities = data?.priorities ?? [];

  const stats = useMemo(() => {
    const enabled = policies.filter((p) => p.enabled);
    const protectedClusters = new Set(enabled.map((p) => p.cluster));
    const protectedVms = mockClusters
      .filter((c) => protectedClusters.has(c.name))
      .reduce((sum, c) => sum + c.vms, 0);
    return {
      enabled: enabled.length,
      total: policies.length,
      protectedVms,
      armed: policies.filter((p) => p.status === "armed").length,
    };
  }, [policies]);

  function toggleHa(policy: HaPolicy, enabled: boolean) {
    setPolicies((prev) =>
      prev.map((p) =>
        p.id === policy.id
          ? { ...p, enabled, status: enabled ? "armed" : "disabled" }
          : p
      )
    );
    setBanner(
      `High availability ${enabled ? "enabled" : "disabled"} for cluster ${policy.cluster}.`
    );
  }

  function updatePolicy(policy: HaPolicy, patch: Partial<HaPolicy>) {
    setPolicies((prev) => prev.map((p) => (p.id === policy.id ? { ...p, ...patch } : p)));
    setBanner(`HA policy updated for ${policy.cluster}.`);
  }

  if (loading && policies.length === 0) {
    return (
      <AppShell>
        <LoadingState text="Loading HA configuration..." />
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

  const nodeColumns: Column<HaNodePriority>[] = [
    {
      key: "node",
      header: "Node",
      sortable: true,
      render: (n) => (
        <div className="flex items-center gap-2">
          <Server className="h-3.5 w-3.5 text-slate-400" />
          <span className="font-medium text-slate-800">{n.node}</span>
        </div>
      ),
    },
    { key: "cluster", header: "Cluster", sortable: true, render: (n) => <span className="text-slate-600">{n.cluster}</span> },
    {
      key: "priority",
      header: "Priority",
      sortable: true,
      className: "w-40",
      render: (n) => (
        <div className="flex items-center gap-2">
          <ProgressBar value={n.priority * 10} color={n.priority >= 8 ? "green" : n.priority >= 5 ? "amber" : "slate"} className="w-20" />
          <span className="text-xs font-medium text-slate-700">{n.priority}</span>
        </div>
      ),
    },
    { key: "state", header: "State", sortable: true, className: "w-28", render: (n) => <StatusBadge status={n.state} /> },
    {
      key: "failoverReady",
      header: "Failover ready",
      sortable: true,
      className: "w-32",
      render: (n) =>
        n.failoverReady ? (
          <span className="inline-flex items-center gap-1 text-xs font-medium text-green-600">
            <CircleCheck className="h-3.5 w-3.5" /> Ready
          </span>
        ) : (
          <span className="inline-flex items-center gap-1 text-xs font-medium text-slate-400">
            <ShieldAlert className="h-3.5 w-3.5" /> Not ready
          </span>
        ),
    },
  ];

  return (
    <AppShell>
      <PageHeader
        title="High Availability"
        subtitle="Automatic restart policies, quorum and failover readiness"
        actions={
          <button
            onClick={reload}
            className="flex items-center gap-1.5 rounded-lg border bg-white px-3 py-1.5 text-sm font-medium text-slate-600 hover:bg-slate-50"
          >
            <HeartPulse className="h-4 w-4" /> Refresh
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
        <MetricCard label="HA enabled clusters" value={`${stats.enabled}/${stats.total}`} sub="Automatic recovery armed" icon={<ShieldCheck className="h-4 w-4" />} />
        <MetricCard label="Protected VMs" value={stats.protectedVms} sub="Covered by failover policy" icon={<Server className="h-4 w-4" />} />
        <MetricCard label="Quorum" value="3 / 3" sub="Clusters with quorum" icon={<HeartPulse className="h-4 w-4" />} />
        <MetricCard label="Last failover" value="16d" sub="28 Oct 2026 · node-gamma" icon={<Clock className="h-4 w-4" />} />
      </div>

      <div className="mb-6 grid gap-4 lg:grid-cols-3">
        {policies.map((policy) => {
          const cluster = mockClusters.find((c) => c.name === policy.cluster);
          return (
            <Card
              key={policy.id}
              title={policy.cluster}
              subtitle={cluster ? `${cluster.nodes} nodes · ${cluster.vms} VMs` : undefined}
              actions={<StatusBadge status={policy.status} />}
            >
              <div className="space-y-4">
                <Toggle
                  checked={policy.enabled}
                  onChange={(v) => toggleHa(policy, v)}
                  label="Automatic restart"
                  description="Restart protected workloads after a host failure"
                />
                <Field label="Restart policy">
                  <select
                    className={selectClass}
                    value={policy.restartPolicy}
                    disabled={!policy.enabled}
                    onChange={(e) => updatePolicy(policy, { restartPolicy: e.target.value as HaPolicy["restartPolicy"] })}
                  >
                    {RESTART_POLICIES.map((p) => <option key={p} value={p}>{p}</option>)}
                  </select>
                </Field>
                <div className="flex items-center justify-between border-t pt-3 text-xs">
                  <span className="text-slate-500">Quorum</span>
                  {policy.quorum ? (
                    <SoftBadge tone="green"><CircleCheck className="h-3 w-3" /> Maintained</SoftBadge>
                  ) : (
                    <SoftBadge tone="red"><ShieldAlert className="h-3 w-3" /> Lost</SoftBadge>
                  )}
                </div>
                <div className="flex items-center justify-between text-xs">
                  <span className="text-slate-500">Last failover</span>
                  <span className="font-medium text-slate-700">{formatDateTime(policy.lastFailover)}</span>
                </div>
              </div>
            </Card>
          );
        })}
      </div>

      <div className="grid gap-4 xl:grid-cols-3">
        <Card
          title="Node priorities"
          subtitle="Preferred restart order during failover"
          className="xl:col-span-2"
          bodyClassName="p-0"
        >
          <div className="p-4">
            {priorities.length === 0 ? (
              <EmptyState icon={Server} title="No nodes" description="Add hypervisor nodes to configure failover priorities." />
            ) : (
              <DataTable columns={nodeColumns} data={priorities} pageSize={8} emptyMessage="No nodes found" />
            )}
          </div>
        </Card>

        <Card title="Failover status" subtitle="Current protection posture" actions={<HeartPulse className="h-4 w-4 text-slate-400" />}>
          <div className="space-y-3">
            {mockClusters.map((cluster) => {
              const policy = policies.find((p) => p.cluster === cluster.name);
              return (
                <div key={cluster.id} className="rounded-lg border bg-slate-50/40 p-3">
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-medium text-slate-800">{cluster.name}</span>
                    <StatusBadge status={policy?.status ?? "disabled"} />
                  </div>
                  <div className="mt-2 grid grid-cols-2 gap-2 text-xs text-slate-500">
                    <span>Nodes online</span>
                    <span className="text-right font-medium text-slate-700">{cluster.nodesOnline}/{cluster.nodes}</span>
                    <span>Quorum</span>
                    <span className="text-right font-medium text-slate-700">{cluster.quorum ? "Yes" : "No"}</span>
                    <span>Restart policy</span>
                    <span className="text-right font-medium text-slate-700">{policy?.restartPolicy ?? "—"}</span>
                  </div>
                </div>
              );
            })}
            <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-700">
              <div className="flex items-center gap-1.5 font-medium">
                <ShieldAlert className="h-3.5 w-3.5" /> Attention required
              </div>
              <p className="mt-1">
                node-zeta is offline and marked not failover-ready. prod-west HA remains disabled.
              </p>
            </div>
          </div>
        </Card>
      </div>
    </AppShell>
  );
}

export default function HaPage() {
  return <HaContent />;
}