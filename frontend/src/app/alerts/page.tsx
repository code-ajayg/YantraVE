"use client";

import { useMemo, useState } from "react";
import { AppShell } from "@/components/layout/AppShell";
import { PageHeader } from "@/components/ui/PageHeader";
import { MetricCard } from "@/components/ui/MetricCard";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { DataTable, type Column } from "@/components/ui/DataTable";
import { EmptyState, LoadingState, ErrorState } from "@/components/ui/States";
import { Card, FilterChip, SearchInput, SoftBadge, Toolbar } from "@/components/ui/Primitives";
import { api } from "@/lib/api";
import type { Alert, AlertSeverity } from "@/lib/types";
import { useAsyncData } from "@/lib/use-async-data";
import { formatDateTime, truncate } from "@/lib/utils";
import {
  Bell, CheckCheck, CheckCircle2, AlertTriangle, Info, XCircle,
  RefreshCw, ShieldAlert,
} from "lucide-react";

type SeverityFilter = "all" | AlertSeverity;
const SEVERITIES: SeverityFilter[] = ["all", "critical", "warning", "info"];

export function AlertsContent() {
  const [alerts, setAlerts] = useState<Alert[]>([]);
  const { loading, error, reload } = useAsyncData(() => api.getAlerts().then((r) => r.data), "alerts", setAlerts);
  const [severity, setSeverity] = useState<SeverityFilter>("all");
  const [onlyOpen, setOnlyOpen] = useState(false);
  const [query, setQuery] = useState("");

  const counts = useMemo(
    () => ({
      critical: alerts.filter((a) => a.severity === "critical").length,
      warning: alerts.filter((a) => a.severity === "warning").length,
      info: alerts.filter((a) => a.severity === "info").length,
      open: alerts.filter((a) => !a.acknowledged).length,
    }),
    [alerts]
  );

  const filtered = useMemo(() => {
    return alerts.filter((a) => {
      if (severity !== "all" && a.severity !== severity) return false;
      if (onlyOpen && a.acknowledged) return false;
      if (query) {
        const q = query.toLowerCase();
        if (
          !a.title.toLowerCase().includes(q) &&
          !a.source.toLowerCase().includes(q) &&
          !a.message.toLowerCase().includes(q)
        ) {
          return false;
        }
      }
      return true;
    });
  }, [alerts, severity, onlyOpen, query]);

  function acknowledge(id: string) {
    setAlerts((prev) => prev.map((a) => (a.id === id ? { ...a, acknowledged: true } : a)));
  }

  function acknowledgeAll() {
    setAlerts((prev) => prev.map((a) => ({ ...a, acknowledged: true })));
  }

  if (loading && alerts.length === 0) {
    return (
      <AppShell>
        <LoadingState text="Loading alerts..." />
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

  const columns: Column<Alert>[] = [
    {
      key: "severity",
      header: "Severity",
      sortable: true,
      className: "w-32",
      render: (a) => <StatusBadge status={a.severity} />,
    },
    {
      key: "title",
      header: "Alert",
      sortable: true,
      render: (a) => (
        <div className="max-w-md">
          <div className="font-medium text-slate-900">{a.title}</div>
          <div className="mt-0.5 text-xs text-slate-500">{truncate(a.message, 90)}</div>
        </div>
      ),
    },
    { key: "source", header: "Source", sortable: true, render: (a) => <span className="font-mono text-xs text-slate-600">{a.source}</span> },
    { key: "createdAt", header: "Created", sortable: true, render: (a) => <span className="text-xs text-slate-500">{formatDateTime(a.createdAt)}</span> },
    {
      key: "acknowledged",
      header: "Status",
      render: (a) =>
        a.acknowledged ? (
          <SoftBadge tone="green"><CheckCircle2 className="h-3 w-3" /> Acknowledged</SoftBadge>
        ) : (
          <SoftBadge tone="amber"><ShieldAlert className="h-3 w-3" /> Open</SoftBadge>
        ),
    },
    {
      key: "actions",
      header: "",
      className: "w-32 text-right",
      render: (a) => (
        <button
          onClick={() => acknowledge(a.id)}
          disabled={a.acknowledged}
          className="inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-xs font-medium text-slate-600 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
        >
          <CheckCheck className="h-3.5 w-3.5" /> Ack
        </button>
      ),
    },
  ];

  const summary = [
    { label: "Critical", value: counts.critical, icon: <XCircle className="h-4 w-4 text-red-500" />, sub: "Immediate action required" },
    { label: "Warning", value: counts.warning, icon: <AlertTriangle className="h-4 w-4 text-amber-500" />, sub: "Investigate soon" },
    { label: "Informational", value: counts.info, icon: <Info className="h-4 w-4 text-blue-500" />, sub: "No action required" },
    { label: "Unacknowledged", value: counts.open, icon: <Bell className="h-4 w-4 text-slate-400" />, sub: "Awaiting operator" },
  ];

  return (
    <AppShell>
      <PageHeader
        title="Alerts & Events"
        subtitle="Platform alerts, threshold breaches and operator acknowledgement"
        actions={
          <>
            <button
              onClick={reload}
              className="flex items-center gap-1.5 rounded-lg border bg-white px-3 py-1.5 text-sm font-medium text-slate-600 hover:bg-slate-50"
            >
              <RefreshCw className="h-4 w-4" /> Refresh
            </button>
            <button
              onClick={acknowledgeAll}
              disabled={counts.open === 0}
              className="flex items-center gap-1.5 rounded-lg bg-blue-600 px-3 py-1.5 text-sm font-medium text-white transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <CheckCheck className="h-4 w-4" /> Acknowledge all
            </button>
          </>
        }
      />

      <div className="mb-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {summary.map((s) => (
          <MetricCard key={s.label} label={s.label} value={s.value} sub={s.sub} icon={s.icon} />
        ))}
      </div>

      <Card
        title="Alert inbox"
        subtitle={`${filtered.length} of ${alerts.length} alerts`}
        className="mb-4"
        actions={
          <Toolbar>
            <SearchInput value={query} onChange={setQuery} placeholder="Search alerts…" />
            <FilterChip active={onlyOpen} onClick={() => setOnlyOpen((v) => !v)}>
              Open only
            </FilterChip>
          </Toolbar>
        }
        bodyClassName="p-0"
      >
        <div className="flex flex-wrap gap-2 border-b px-4 py-3">
          {SEVERITIES.map((s) => (
            <FilterChip
              key={s}
              active={severity === s}
              onClick={() => setSeverity(s)}
              count={s === "all" ? alerts.length : counts[s]}
            >
              {s === "all" ? "All severities" : s.charAt(0).toUpperCase() + s.slice(1)}
            </FilterChip>
          ))}
        </div>
        <div className="p-4">
          {filtered.length === 0 && alerts.length === 0 ? (
            <EmptyState
              icon={Bell}
              title="No alerts"
              description="All systems are nominal. New alerts will appear here."
            />
          ) : (
            <DataTable
              columns={columns}
              data={filtered}
              pageSize={8}
              emptyMessage="No alerts match the current filters"
            />
          )}
        </div>
      </Card>

      <Card title="Alert routing" subtitle="Where notifications are delivered" bodyClassName="p-0">
        <div className="divide-y divide-slate-100 text-sm">
          {[
            { channel: "Email", target: "ops-oncall@ityantra.io", events: "Critical, Warning", enabled: true },
            { channel: "Slack", target: "#yantra-alerts", events: "Critical", enabled: true },
            { channel: "Webhook", target: "https://hooks.ityantra.io/yantra", events: "All", enabled: false },
            { channel: "Syslog", target: "10.0.0.30:514", events: "All", enabled: true },
          ].map((route) => (
            <div key={route.channel} className="flex items-center justify-between px-4 py-3">
              <div>
                <div className="font-medium text-slate-800">{route.channel}</div>
                <div className="text-xs text-slate-400">{route.target}</div>
              </div>
              <div className="flex items-center gap-3">
                <span className="text-xs text-slate-500">{route.events}</span>
                <SoftBadge tone={route.enabled ? "green" : "slate"}>{route.enabled ? "Active" : "Disabled"}</SoftBadge>
              </div>
            </div>
          ))}
        </div>
      </Card>
    </AppShell>
  );
}

export default function AlertsPage() {
  return <AlertsContent />;
}