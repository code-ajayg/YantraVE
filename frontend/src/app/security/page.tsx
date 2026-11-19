"use client";

import { useMemo, useState } from "react";
import { AppShell } from "@/components/layout/AppShell";
import { PageHeader } from "@/components/ui/PageHeader";
import { MetricCard } from "@/components/ui/MetricCard";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { DataTable, type Column } from "@/components/ui/DataTable";
import { EmptyState, LoadingState, ErrorState } from "@/components/ui/States";
import { Card, Field, FilterChip, SearchInput, SoftBadge, Toolbar, Toggle, inputClass, selectClass } from "@/components/ui/Primitives";
import { mockAuditEvents } from "@/lib/mock-data";
import type { AuditEvent } from "@/lib/types";
import { delay, useAsyncData, wait } from "@/lib/use-async-data";
import { formatDateTime } from "@/lib/utils";
import {
  Shield, ShieldCheck, ShieldAlert, KeyRound, Timer, FileLock2, Save,
  CheckCircle2, RefreshCw, Download, Fingerprint,
} from "lucide-react";

type SeverityFilter = "all" | "info" | "warning" | "critical";
type CategoryFilter = "all" | AuditEvent["category"];
const SEVERITIES: SeverityFilter[] = ["all", "critical", "warning", "info"];
const CATEGORIES: CategoryFilter[] = ["all", "auth", "vm", "config", "security", "storage", "network"];

const RESULT_TONE = { success: "green", failure: "red" } as const;

export function SecurityContent() {
  const [events, setEvents] = useState<AuditEvent[]>([]);
  const { loading, error, reload } = useAsyncData(() => delay(mockAuditEvents), "audit", setEvents);
  const [severity, setSeverity] = useState<SeverityFilter>("all");
  const [category, setCategory] = useState<CategoryFilter>("all");
  const [query, setQuery] = useState("");
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);

  const [settings, setSettings] = useState({
    mfaRequired: true,
    passwordMinLength: 14,
    passwordComplexity: true,
    sessionTimeout: 30,
    ipAllowlist: true,
    allowedCidr: "10.0.0.0/8, 172.16.0.0/12",
    auditRetention: 90,
  });

  const filtered = useMemo(() => {
    return events.filter((e) => {
      if (severity !== "all" && e.severity !== severity) return false;
      if (category !== "all" && e.category !== category) return false;
      if (query) {
        const q = query.toLowerCase();
        if (
          !e.actor.toLowerCase().includes(q) &&
          !e.action.toLowerCase().includes(q) &&
          !e.target.toLowerCase().includes(q) &&
          !e.ipAddress.includes(q)
        ) {
          return false;
        }
      }
      return true;
    });
  }, [events, severity, category, query]);

  const failedSignIns = events.filter((e) => e.action === "auth.login" && e.result === "failure").length;
  const criticalEvents = events.filter((e) => e.severity === "critical").length;

  const score = useMemo(() => {
    let value = 0;
    if (settings.mfaRequired) value += 25;
    if (settings.passwordMinLength >= 12) value += 20;
    if (settings.passwordComplexity) value += 15;
    if (settings.sessionTimeout <= 60) value += 15;
    if (settings.ipAllowlist) value += 15;
    if (settings.auditRetention >= 90) value += 10;
    return value;
  }, [settings]);

  async function saveSettings() {
    setSaving(true);
    setSaved(false);
    await wait(550);
    setSaving(false);
    setSaved(true);
  }

  if (loading && events.length === 0) {
    return (
      <AppShell>
        <LoadingState text="Loading audit trail..." />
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

  const columns: Column<AuditEvent>[] = [
    { key: "timestamp", header: "Time", sortable: true, className: "w-44", render: (e) => <span className="text-xs text-slate-500">{formatDateTime(e.timestamp)}</span> },
    { key: "actor", header: "Actor", sortable: true, render: (e) => <span className="font-medium text-slate-800">{e.actor}</span> },
    { key: "action", header: "Action", sortable: true, render: (e) => <span className="font-mono text-xs text-slate-600">{e.action}</span> },
    { key: "target", header: "Target", sortable: true, render: (e) => <span className="text-slate-600">{e.target}</span> },
    {
      key: "category",
      header: "Category",
      sortable: true,
      className: "w-28",
      render: (e) => <SoftBadge tone="slate">{e.category}</SoftBadge>,
    },
    { key: "severity", header: "Severity", sortable: true, className: "w-28", render: (e) => <StatusBadge status={e.severity} /> },
    {
      key: "result",
      header: "Result",
      sortable: true,
      className: "w-28",
      render: (e) => <SoftBadge tone={RESULT_TONE[e.result]}>{e.result === "success" ? "Success" : "Failure"}</SoftBadge>,
    },
    { key: "ipAddress", header: "Source IP", sortable: true, render: (e) => <span className="font-mono text-xs text-slate-500">{e.ipAddress}</span> },
  ];

  return (
    <AppShell>
      <PageHeader
        title="Security & Audit"
        subtitle="Access policy, authentication hardening and immutable audit trail"
        actions={
          <>
            <button
              onClick={reload}
              className="flex items-center gap-1.5 rounded-lg border bg-white px-3 py-1.5 text-sm font-medium text-slate-600 hover:bg-slate-50"
            >
              <RefreshCw className="h-4 w-4" /> Refresh
            </button>
            <button
              onClick={saveSettings}
              disabled={saving}
              className="flex items-center gap-1.5 rounded-lg bg-blue-600 px-3 py-1.5 text-sm font-medium text-white transition hover:bg-blue-700 disabled:opacity-60"
            >
              {saved ? <CheckCircle2 className="h-4 w-4" /> : <Save className="h-4 w-4" />}
              {saving ? "Saving..." : saved ? "Saved" : "Save changes"}
            </button>
          </>
        }
      />

      <div className="mb-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <MetricCard
          label="Security score"
          value={`${score}/100`}
          sub={score >= 90 ? "Strong posture" : score >= 70 ? "Adequate posture" : "Needs attention"}
          icon={<ShieldCheck className="h-4 w-4" />}
        />
        <MetricCard label="MFA enforcement" value={settings.mfaRequired ? "Enforced" : "Optional"} sub="Platform-wide policy" icon={<Fingerprint className="h-4 w-4" />} />
        <MetricCard label="Failed sign-ins" value={failedSignIns} sub="Last 24 hours" icon={<ShieldAlert className="h-4 w-4 text-red-500" />} />
        <MetricCard label="Critical events" value={criticalEvents} sub="Requires review" icon={<Shield className="h-4 w-4 text-amber-500" />} />
      </div>

      <div className="mb-6 grid gap-4 lg:grid-cols-3">
        <Card title="Authentication" subtitle="Identity and access policy" actions={<KeyRound className="h-4 w-4 text-slate-400" />}>
          <div className="space-y-4">
            <Toggle
              checked={settings.mfaRequired}
              onChange={(v) => setSettings({ ...settings, mfaRequired: v })}
              label="Require MFA for all users"
              description="TOTP or hardware key at every sign-in"
            />
            <div className="border-t pt-4">
              <Toggle
                checked={settings.passwordComplexity}
                onChange={(v) => setSettings({ ...settings, passwordComplexity: v })}
                label="Enforce password complexity"
                description="Uppercase, lowercase, number and symbol"
              />
            </div>
            <Field label="Minimum password length" hint={`Current policy: ${settings.passwordMinLength} characters`}>
              <input
                type="number"
                min={8}
                max={64}
                className={inputClass}
                value={settings.passwordMinLength}
                onChange={(e) => setSettings({ ...settings, passwordMinLength: Number(e.target.value) })}
              />
            </Field>
          </div>
        </Card>

        <Card title="Session policy" subtitle="Session lifetime and device binding" actions={<Timer className="h-4 w-4 text-slate-400" />}>
          <div className="space-y-4">
            <Field label="Session timeout (minutes)">
              <select
                className={selectClass}
                value={settings.sessionTimeout}
                onChange={(e) => setSettings({ ...settings, sessionTimeout: Number(e.target.value) })}
              >
                {[15, 30, 60, 120, 240, 480].map((m) => <option key={m} value={m}>{m} minutes</option>)}
              </select>
            </Field>
            <Toggle
              checked={settings.ipAllowlist}
              onChange={(v) => setSettings({ ...settings, ipAllowlist: v })}
              label="Restrict console to allowlisted networks"
              description="Blocks administrative access from public addresses"
            />
            <Field label="Allowed CIDR ranges" hint="Comma separated">
              <textarea
                className={`${inputClass} min-h-20`}
                value={settings.allowedCidr}
                onChange={(e) => setSettings({ ...settings, allowedCidr: e.target.value })}
              />
            </Field>
          </div>
        </Card>

        <Card title="Audit retention" subtitle="Tamper-evident log storage" actions={<FileLock2 className="h-4 w-4 text-slate-400" />}>
          <div className="space-y-4">
            <Field label="Retention period (days)">
              <select
                className={selectClass}
                value={settings.auditRetention}
                onChange={(e) => setSettings({ ...settings, auditRetention: Number(e.target.value) })}
              >
                {[30, 60, 90, 180, 365].map((d) => <option key={d} value={d}>{d} days</option>)}
              </select>
            </Field>
            <div className="rounded-lg border bg-slate-50/60 p-3 text-xs text-slate-500">
              <div className="flex justify-between py-0.5"><span>Storage used</span><span className="font-medium text-slate-700">42.8 GB</span></div>
              <div className="flex justify-between py-0.5"><span>Events indexed</span><span className="font-medium text-slate-700">1.28M</span></div>
              <div className="flex justify-between py-0.5"><span>Integrity checks</span><span className="font-medium text-green-600">Passing</span></div>
            </div>
            <button className="flex w-full items-center justify-center gap-1.5 rounded-lg border px-3 py-2 text-sm font-medium text-slate-600 hover:bg-slate-50">
              <Download className="h-4 w-4" /> Export audit archive
            </button>
          </div>
        </Card>
      </div>

      <Card
        title="Audit log"
        subtitle={`${filtered.length} of ${events.length} events`}
        actions={
          <Toolbar>
            <SearchInput value={query} onChange={setQuery} placeholder="Search actor, action, IP…" />
          </Toolbar>
        }
        bodyClassName="p-0"
      >
        <div className="space-y-2 border-b px-4 py-3">
          <div className="flex flex-wrap gap-2">
            {SEVERITIES.map((s) => (
              <FilterChip key={s} active={severity === s} onClick={() => setSeverity(s)}>
                {s === "all" ? "All severities" : s.charAt(0).toUpperCase() + s.slice(1)}
              </FilterChip>
            ))}
          </div>
          <div className="flex flex-wrap gap-2">
            {CATEGORIES.map((c) => (
              <FilterChip key={c} active={category === c} onClick={() => setCategory(c)}>
                {c === "all" ? "All categories" : c.charAt(0).toUpperCase() + c.slice(1)}
              </FilterChip>
            ))}
          </div>
        </div>
        <div className="p-4">
          {events.length === 0 ? (
            <EmptyState icon={FileLock2} title="No audit events" description="Administrative actions will be recorded here." />
          ) : (
            <DataTable columns={columns} data={filtered} pageSize={10} emptyMessage="No events match the current filters" />
          )}
        </div>
      </Card>
    </AppShell>
  );
}

export default function SecurityPage() {
  return <SecurityContent />;
}