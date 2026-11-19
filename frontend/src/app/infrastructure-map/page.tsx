"use client";

import { useMemo, useState } from "react";
import { AppShell } from "@/components/layout/AppShell";
import { PageHeader } from "@/components/ui/PageHeader";
import { MetricCard } from "@/components/ui/MetricCard";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { ResourceBar } from "@/components/ui/ResourceBar";
import { EmptyState, LoadingState, ErrorState } from "@/components/ui/States";
import { SoftBadge, Toolbar } from "@/components/ui/Primitives";
import { api } from "@/lib/api";
import { mockClusters, mockNodes, mockVMs } from "@/lib/mock-data";
import type { HypervisorNode, VM, VMState } from "@/lib/types";
import { useAsyncData } from "@/lib/use-async-data";
import { cn } from "@/lib/utils";
import {
  Network, Server, Layers, Monitor, ChevronDown, ChevronRight, Maximize2, Minimize2, Circle,
} from "lucide-react";

const VM_DOT: Record<VMState, string> = {
  running: "bg-green-500",
  stopped: "bg-slate-400",
  paused: "bg-amber-500",
  creating: "bg-blue-500",
  error: "bg-red-500",
  "definition-only": "bg-slate-300",
};

export function InfrastructureMapContent() {
  const { data, loading, error, reload } = useAsyncData(async () => {
    const [clusters, nodes, vms] = await Promise.all([
      api.getClusters(),
      api.getNodes(),
      api.getVMs(),
    ]);
    return { clusters: clusters.data, nodes: nodes.data, vms: vms.data };
  }, "infrastructure-map");

  const [collapsed, setCollapsed] = useState<Record<string, boolean>>({});

  const topology = useMemo(() => {
    const clusters = data?.clusters ?? mockClusters;
    const nodes = data?.nodes ?? mockNodes;
    const vms = data?.vms ?? mockVMs;
    return clusters.map((cluster) => {
      const clusterNodes = nodes
        .filter((n) => n.cluster === cluster.name)
        .map((node) => ({
          ...node,
          vms: vms.filter((v) => v.hostId === node.id),
        }));
      return { cluster, nodes: clusterNodes };
    });
  }, [data]);

  const summary = useMemo(() => {
    const nodes = topology.flatMap((c) => c.nodes);
    const vms = topology.flatMap((c) => c.nodes.flatMap((n) => n.vms));
    return {
      clusters: topology.length,
      nodesOnline: nodes.filter((n) => n.state === "online").length,
      nodes: nodes.length,
      vmsRunning: vms.filter((v) => v.state === "running").length,
      vms: vms.length,
    };
  }, [topology]);

  if (loading && topology.length === 0) {
    return (
      <AppShell>
        <LoadingState text="Building topology..." />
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

  function toggle(clusterId: string) {
    setCollapsed((prev) => ({ ...prev, [clusterId]: !prev[clusterId] }));
  }

  function collapseAll() {
    setCollapsed(Object.fromEntries(topology.map((c) => [c.cluster.id, true])));
  }

  function expandAll() {
    setCollapsed(Object.fromEntries(topology.map((c) => [c.cluster.id, false])));
  }

  return (
    <AppShell>
      <PageHeader
        title="Infrastructure Map"
        subtitle="Cluster, host and virtual machine topology at a glance"
        actions={
          <Toolbar>
            <button
              onClick={expandAll}
              className="flex items-center gap-1.5 rounded-lg border bg-white px-3 py-1.5 text-sm font-medium text-slate-600 hover:bg-slate-50"
            >
              <Maximize2 className="h-4 w-4" /> Expand all
            </button>
            <button
              onClick={collapseAll}
              className="flex items-center gap-1.5 rounded-lg border bg-white px-3 py-1.5 text-sm font-medium text-slate-600 hover:bg-slate-50"
            >
              <Minimize2 className="h-4 w-4" /> Collapse all
            </button>
          </Toolbar>
        }
      />

      <div className="mb-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <MetricCard label="Clusters" value={summary.clusters} sub="Availability domains" icon={<Layers className="h-4 w-4" />} />
        <MetricCard label="Nodes online" value={`${summary.nodesOnline}/${summary.nodes}`} sub="Hypervisor hosts" icon={<Server className="h-4 w-4" />} />
        <MetricCard label="VMs running" value={`${summary.vmsRunning}/${summary.vms}`} sub="Across all clusters" icon={<Monitor className="h-4 w-4" />} />
        <MetricCard label="Network links" value={topology.length} sub="Bridge backed" icon={<Network className="h-4 w-4" />} />
      </div>

      <div className="rounded-lg border bg-white p-4 shadow-sm">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm font-semibold text-slate-700">Live topology</h3>
          <div className="flex flex-wrap items-center gap-3 text-[11px] text-slate-500">
            <span className="inline-flex items-center gap-1"><Circle className="h-2.5 w-2.5 fill-green-500 text-green-500" /> Running</span>
            <span className="inline-flex items-center gap-1"><Circle className="h-2.5 w-2.5 fill-amber-500 text-amber-500" /> Paused</span>
            <span className="inline-flex items-center gap-1"><Circle className="h-2.5 w-2.5 fill-slate-400 text-slate-400" /> Stopped</span>
            <span className="inline-flex items-center gap-1"><Circle className="h-2.5 w-2.5 fill-red-500 text-red-500" /> Error</span>
          </div>
        </div>

        {topology.length === 0 ? (
          <EmptyState icon={Network} title="No topology" description="Add clusters and nodes to render the infrastructure map." />
        ) : (
          <div className="overflow-x-auto pb-2">
            <div className="flex min-w-max flex-col items-center">
              <div className="flex items-center gap-3 rounded-xl border border-blue-200 bg-blue-50 px-6 py-3 shadow-sm">
                <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-blue-600 text-white">
                  <Network className="h-4 w-4" />
                </span>
                <div>
                  <div className="text-sm font-semibold text-slate-900">ItyantraVE</div>
                  <div className="text-[11px] text-slate-500">
                    {summary.clusters} clusters · {summary.nodes} nodes · {summary.vms} VMs
                  </div>
                </div>
              </div>

              <div className="h-6 w-px bg-slate-300" />

              <div className="flex items-start gap-8">
                {topology.map(({ cluster, nodes }) => {
                  const isCollapsed = collapsed[cluster.id] ?? false;
                  return (
                    <div key={cluster.id} className="flex flex-col items-center">
                      <div className="h-6 w-px bg-slate-300" />

                      <div className="w-80 rounded-xl border bg-white shadow-sm">
                        <button
                          onClick={() => toggle(cluster.id)}
                          className="flex w-full items-center justify-between gap-2 border-b px-3 py-2.5 text-left"
                        >
                          <div className="flex items-center gap-2">
                            {isCollapsed ? <ChevronRight className="h-4 w-4 text-slate-400" /> : <ChevronDown className="h-4 w-4 text-slate-400" />}
                            <Layers className="h-4 w-4 text-blue-500" />
                            <span className="text-sm font-semibold text-slate-800">{cluster.name}</span>
                            <StatusBadge status={cluster.state} />
                          </div>
                          <span className="text-[11px] text-slate-400">{cluster.nodesOnline}/{cluster.nodes} nodes</span>
                        </button>
                        <div className="flex items-center justify-between px-3 py-2 text-[11px] text-slate-500">
                          <span>{cluster.vmsRunning}/{cluster.vms} VMs running</span>
                          <SoftBadge tone={cluster.haEnabled ? "green" : "slate"}>HA {cluster.haEnabled ? "on" : "off"}</SoftBadge>
                        </div>
                      </div>

                      {!isCollapsed && (
                        <>
                          <div className="h-4 w-px bg-slate-300" />
                          <div className="space-y-3 border-l-2 border-slate-200 pl-5">
                            {nodes.length === 0 && (
                              <div className="rounded-lg border border-dashed px-4 py-3 text-xs text-slate-400">
                                No nodes in this cluster
                              </div>
                            )}
                            {nodes.map((node) => (
                              <NodeCard key={node.id} node={node} />
                            ))}
                          </div>
                        </>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}
      </div>

      <div className="mt-4 grid gap-4 sm:grid-cols-3">
        <div className="rounded-lg border bg-white p-4 shadow-sm">
          <div className="text-xs font-medium uppercase tracking-wider text-slate-500">Aggregation</div>
          <p className="mt-1 text-sm text-slate-600">
            Topology aggregates cluster membership, host health and VM placement in real time from the management plane.
          </p>
        </div>
        <div className="rounded-lg border bg-white p-4 shadow-sm">
          <div className="text-xs font-medium uppercase tracking-wider text-slate-500">Quorum</div>
          <p className="mt-1 text-sm text-slate-600">
            Clusters require an odd number of online nodes. prod-west is currently at risk with one node offline.
          </p>
        </div>
        <div className="rounded-lg border bg-white p-4 shadow-sm">
          <div className="text-xs font-medium uppercase tracking-wider text-slate-500">Placement</div>
          <p className="mt-1 text-sm text-slate-600">
            Virtual machines are pinned to their host definition. Enable anti-affinity rules to spread replicas across nodes.
          </p>
        </div>
      </div>
    </AppShell>
  );
}

function NodeCard({ node }: { node: HypervisorNode & { vms: VM[] } }) {
  const offline = node.state === "offline";
  return (
    <div className={cn(
      "w-72 rounded-xl border bg-white shadow-sm",
      offline ? "border-dashed border-slate-300 opacity-80" : "border-slate-200"
    )}>
      <div className="flex items-center justify-between gap-2 border-b px-3 py-2">
        <div className="flex items-center gap-2">
          <Server className={cn("h-4 w-4", offline ? "text-slate-300" : "text-slate-500")} />
          <span className="text-xs font-semibold text-slate-800">{node.name}</span>
        </div>
        <StatusBadge status={node.state} />
      </div>
      <div className="space-y-2 px-3 py-2.5">
        <div className="flex justify-between text-[10px] text-slate-400">
          <span className="font-mono">{node.managementIp}</span>
          <span>{node.cpuCores}C / {node.cpuThreads}T</span>
        </div>
        <div className="grid grid-cols-2 gap-2">
          <ResourceBar label="CPU" value={node.cpuUtilPct} />
          <ResourceBar label="Mem" value={node.memUtilPct} color="green" />
        </div>
        <div className="border-t pt-2">
          <div className="mb-1 flex items-center justify-between text-[10px] text-slate-400">
            <span>Virtual machines</span>
            <span>{node.vms.length}</span>
          </div>
          {node.vms.length === 0 ? (
            <div className="text-[10px] text-slate-300">No workloads placed</div>
          ) : (
            <div className="flex flex-wrap gap-1">
              {node.vms.slice(0, 6).map((vm) => (
                <span
                  key={vm.id}
                  className="inline-flex max-w-[7.5rem] items-center gap-1 truncate rounded border bg-slate-50 px-1.5 py-0.5 text-[10px] text-slate-600"
                  title={`${vm.name} · ${vm.state}`}
                >
                  <span className={cn("h-1.5 w-1.5 shrink-0 rounded-full", VM_DOT[vm.state])} />
                  <span className="truncate">{vm.name}</span>
                </span>
              ))}
              {node.vms.length > 6 && (
                <span className="rounded border bg-slate-50 px-1.5 py-0.5 text-[10px] text-slate-400">
                  +{node.vms.length - 6}
                </span>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export default function InfrastructureMapPage() {
  return <InfrastructureMapContent />;
}