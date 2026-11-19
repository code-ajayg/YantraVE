"use client";

import { useMemo, useState } from "react";
import { AppShell } from "@/components/layout/AppShell";
import { PageHeader } from "@/components/ui/PageHeader";
import { Card, Field, SoftBadge, Toggle, inputClass, selectClass } from "@/components/ui/Primitives";
import { wait } from "@/lib/use-async-data";
import { cn } from "@/lib/utils";
import {
  Save, RotateCcw, Eye, EyeOff, Copy, Check, ServerCog, Globe, Braces, SlidersHorizontal,
} from "lucide-react";

const DEFAULTS = {
  hostname: "yantra-ve-01",
  timezone: "UTC",
  bridge: "br-prod",
  libvirtUri: "qemu+tcp://127.0.0.1/system",
  defaultCluster: "prod-east",
  apiToken: "yve_live_8c41f0b2d7a94e6c",
  logLevel: "info",
  metricsRetention: 30,
  liveMigration: true,
  autoUpdates: false,
  telemetry: false,
};

type SettingsForm = typeof DEFAULTS;

export function SettingsContent() {
  const [form, setForm] = useState<SettingsForm>(DEFAULTS);
  const [showToken, setShowToken] = useState(false);
  const [copied, setCopied] = useState(false);
  const [saving, setSaving] = useState(false);
  const [savedAt, setSavedAt] = useState<string | null>(null);

  const dirty = useMemo(() => JSON.stringify(form) !== JSON.stringify(DEFAULTS), [form]);

  function update<K extends keyof SettingsForm>(key: K, value: SettingsForm[K]) {
    setForm((prev) => ({ ...prev, [key]: value }));
  }

  async function save() {
    setSaving(true);
    await wait(600);
    setSaving(false);
    setSavedAt(new Date().toISOString());
  }

  function discard() {
    setForm(DEFAULTS);
    setSavedAt(null);
  }

  async function copyToken() {
    try {
      await navigator.clipboard.writeText(form.apiToken);
      setCopied(true);
      await wait(1600);
      setCopied(false);
    } catch {
      setCopied(false);
    }
  }

  function regenerateToken() {
    const random = Array.from({ length: 24 }, () => "0123456789abcdef"[Math.floor(Math.random() * 16)]).join("");
    update("apiToken", `yve_live_${random}`);
    setCopied(false);
  }

  const maskedToken = showToken ? form.apiToken : `${form.apiToken.slice(0, 12)}${"•".repeat(12)}`;

  return (
    <AppShell>
      <PageHeader
        title="System Settings"
        subtitle="Platform identity, hypervisor connectivity and API access"
        actions={
          <>
            <button
              onClick={discard}
              disabled={!dirty || saving}
              className="flex items-center gap-1.5 rounded-lg border bg-white px-3 py-1.5 text-sm font-medium text-slate-600 hover:bg-slate-50 disabled:opacity-40"
            >
              <RotateCcw className="h-4 w-4" /> Discard
            </button>
            <button
              onClick={save}
              disabled={saving || !dirty}
              className="flex items-center gap-1.5 rounded-lg bg-blue-600 px-3 py-1.5 text-sm font-medium text-white transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <Save className="h-4 w-4" /> {saving ? "Saving..." : "Save changes"}
            </button>
          </>
        }
      />

      {savedAt && !dirty && (
        <div className="mb-4 flex items-center gap-2 rounded-lg border border-green-200 bg-green-50 px-4 py-2.5 text-sm text-green-700">
          <Check className="h-4 w-4" /> Settings saved successfully. Configuration is now active across all nodes.
        </div>
      )}

      <div className="grid gap-4 lg:grid-cols-3">
        <div className="space-y-4 lg:col-span-2">
          <Card title="General" subtitle="Platform identity and regional defaults" actions={<Globe className="h-4 w-4 text-slate-400" />}>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Hostname" hint="FQDN used for TLS certificates and agent enrolment">
                <input className={inputClass} value={form.hostname} onChange={(e) => update("hostname", e.target.value)} />
              </Field>
              <Field label="Timezone">
                <select className={selectClass} value={form.timezone} onChange={(e) => update("timezone", e.target.value)}>
                  {["UTC", "Asia/Kolkata", "Europe/London", "America/New_York", "Asia/Singapore"].map((tz) => (
                    <option key={tz} value={tz}>{tz}</option>
                  ))}
                </select>
              </Field>
            </div>
          </Card>

          <Card title="Virtualization" subtitle="Libvirt connectivity and cluster defaults" actions={<ServerCog className="h-4 w-4 text-slate-400" />}>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Default bridge" hint="Bridge used for new virtual machine interfaces">
                <input className={inputClass} value={form.bridge} onChange={(e) => update("bridge", e.target.value)} />
              </Field>
              <Field label="Default cluster">
                <select className={selectClass} value={form.defaultCluster} onChange={(e) => update("defaultCluster", e.target.value)}>
                  {["prod-east", "prod-west", "staging"].map((c) => <option key={c} value={c}>{c}</option>)}
                </select>
              </Field>
              <Field label="Libvirt URI" hint="Connection string for the local hypervisor daemon" className="sm:col-span-2">
                <input className={`${inputClass} font-mono text-xs`} value={form.libvirtUri} onChange={(e) => update("libvirtUri", e.target.value)} />
              </Field>
            </div>
            <div className="mt-4 space-y-3 border-t pt-4">
              <Toggle
                checked={form.liveMigration}
                onChange={(v) => update("liveMigration", v)}
                label="Enable live migration"
                description="Allow running workloads to move between hosts without downtime"
              />
              <Toggle
                checked={form.autoUpdates}
                onChange={(v) => update("autoUpdates", v)}
                label="Automatic security updates"
                description="Apply hypervisor patches during the maintenance window"
              />
            </div>
          </Card>

          <Card title="API access" subtitle="Programmatic integration credentials" actions={<Braces className="h-4 w-4 text-slate-400" />}>
            <Field label="API token" hint="Treat this token like a password. Rotate it regularly.">
              <div className="flex gap-2">
                <div className="relative flex-1">
                  <input
                    readOnly
                    className={`${inputClass} pr-9 font-mono text-xs`}
                    value={maskedToken}
                  />
                  <button
                    type="button"
                    onClick={() => setShowToken((v) => !v)}
                    className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                    aria-label={showToken ? "Hide token" : "Show token"}
                  >
                    {showToken ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
                <button
                  type="button"
                  onClick={copyToken}
                  className="inline-flex items-center gap-1.5 rounded-lg border px-3 py-2 text-sm font-medium text-slate-600 hover:bg-slate-50"
                >
                  {copied ? <Check className="h-4 w-4 text-green-600" /> : <Copy className="h-4 w-4" />}
                  {copied ? "Copied" : "Copy"}
                </button>
                <button
                  type="button"
                  onClick={regenerateToken}
                  className="inline-flex items-center gap-1.5 rounded-lg border px-3 py-2 text-sm font-medium text-slate-600 hover:bg-slate-50"
                >
                  <RotateCcw className="h-4 w-4" /> Rotate
                </button>
              </div>
            </Field>
            <div className="mt-3 flex items-center gap-2 text-xs text-slate-400">
              <SoftBadge tone="green">Active</SoftBadge>
              <span>Last used 2 hours ago from 10.0.0.5 · scopes: vms:read, vms:write</span>
            </div>
          </Card>
        </div>

        <div className="space-y-4">
          <Card title="Observability" subtitle="Logging and metric retention" actions={<SlidersHorizontal className="h-4 w-4 text-slate-400" />}>
            <div className="space-y-4">
              <Field label="Log level">
                <select className={selectClass} value={form.logLevel} onChange={(e) => update("logLevel", e.target.value)}>
                  {["debug", "info", "warning", "error"].map((l) => <option key={l} value={l}>{l}</option>)}
                </select>
              </Field>
              <Field label="Metrics retention (days)">
                <input
                  type="number"
                  min={7}
                  max={365}
                  className={inputClass}
                  value={form.metricsRetention}
                  onChange={(e) => update("metricsRetention", Number(e.target.value))}
                />
              </Field>
              <Toggle
                checked={form.telemetry}
                onChange={(v) => update("telemetry", v)}
                label="Anonymous telemetry"
                description="Share aggregate usage to improve the platform"
              />
            </div>
          </Card>

          <Card title="Platform" subtitle="Build and runtime information">
            <dl className="space-y-2 text-sm">
              {[
                ["Version", "ItyantraVE 2.4.1"],
                ["Edition", "Enterprise"],
                ["License", "Perpetual · 64 sockets"],
                ["Support", "24x7 · Premium"],
                ["Last upgrade", "2026-11-02"],
              ].map(([k, v]) => (
                <div key={k} className="flex justify-between gap-3">
                  <dt className="text-slate-500">{k}</dt>
                  <dd className="text-right font-medium text-slate-800">{v}</dd>
                </div>
              ))}
            </dl>
            <div className={cn(
              "mt-4 rounded-lg border px-3 py-2 text-xs",
              dirty ? "border-amber-200 bg-amber-50 text-amber-700" : "border-slate-200 bg-slate-50 text-slate-500"
            )}>
              {dirty ? "You have unsaved changes." : "All changes are saved."}
            </div>
          </Card>
        </div>
      </div>

      <div className="mt-4 flex items-center justify-between rounded-lg border bg-white px-4 py-3 shadow-sm">
        <span className="text-xs text-slate-500">
          Changes apply to the management plane only. Hypervisor agents pick up new settings within 60 seconds.
        </span>
        <button
          onClick={save}
          disabled={saving || !dirty}
          className="flex items-center gap-1.5 rounded-lg bg-blue-600 px-3 py-1.5 text-sm font-medium text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50"
        >
          <Save className="h-4 w-4" /> Save changes
        </button>
      </div>
    </AppShell>
  );
}

export default function SettingsPage() {
  return <SettingsContent />;
}