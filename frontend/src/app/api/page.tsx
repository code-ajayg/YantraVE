"use client";

import { useMemo, useState } from "react";
import { AppShell } from "@/components/layout/AppShell";
import { PageHeader } from "@/components/ui/PageHeader";
import { MetricCard } from "@/components/ui/MetricCard";
import { DataTable, type Column } from "@/components/ui/DataTable";
import { EmptyState, LoadingState, ErrorState } from "@/components/ui/States";
import { Card, Field, FilterChip, Modal, SearchInput, SoftBadge, inputClass, selectClass } from "@/components/ui/Primitives";
import { ConfirmationDialog } from "@/components/ui/ConfirmationDialog";
import { mockApiEndpoints, mockApiKeys } from "@/lib/mock-data";
import type { ApiEndpoint, ApiKey } from "@/lib/types";
import { delay, useAsyncData, wait } from "@/lib/use-async-data";
import { cn, formatDate, formatDateTime, truncate } from "@/lib/utils";
import {
  Code2, KeyRound, Plus, Copy, Check, Trash2, ShieldCheck, Terminal, BookOpen, Braces,
} from "lucide-react";

const API_BASE_URL = process.env.NEXT_PUBLIC_API_BASE || "http://127.0.0.1:8080/api/v1";

type MethodFilter = "all" | ApiEndpoint["method"];
const METHODS: MethodFilter[] = ["all", "GET", "POST", "PUT", "PATCH", "DELETE"];

const METHOD_TONE: Record<ApiEndpoint["method"], "green" | "blue" | "amber" | "purple" | "red"> = {
  GET: "green",
  POST: "blue",
  PUT: "amber",
  PATCH: "purple",
  DELETE: "red",
};

const ALL_SCOPES = ["vms:read", "vms:write", "tasks:read", "metrics:read", "alerts:read", "backups:read"];

export function ApiContent() {
  const [keys, setKeys] = useState<ApiKey[]>([]);
  const { data, loading, error, reload } = useAsyncData(async () => {
    await delay(null, 200);
    return { endpoints: mockApiEndpoints, keys: mockApiKeys };
  }, "api", (result) => setKeys(result.keys));
  const [method, setMethod] = useState<MethodFilter>("all");
  const [query, setQuery] = useState("");
  const [showCreate, setShowCreate] = useState(false);
  const [form, setForm] = useState({ name: "", scopes: ["vms:read"] as string[], expiry: "90" });
  const [newSecret, setNewSecret] = useState<string | null>(null);
  const [revokeTarget, setRevokeTarget] = useState<ApiKey | null>(null);
  const [copied, setCopied] = useState<string | null>(null);

  const endpoints = useMemo(() => data?.endpoints ?? [], [data]);

  const filteredEndpoints = useMemo(() => {
    return endpoints.filter((e) => {
      if (method !== "all" && e.method !== method) return false;
      if (query) {
        const q = query.toLowerCase();
        if (!e.path.toLowerCase().includes(q) && !e.description.toLowerCase().includes(q)) return false;
      }
      return true;
    });
  }, [endpoints, method, query]);

  const methodCounts = useMemo(() => {
    const counts: Record<MethodFilter, number> = { all: endpoints.length, GET: 0, POST: 0, PUT: 0, PATCH: 0, DELETE: 0 };
    for (const e of endpoints) counts[e.method] += 1;
    return counts;
  }, [endpoints]);

  const activeKeys = keys.filter((k) => k.active).length;

  async function copy(value: string, id: string) {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(id);
      await wait(1600);
      setCopied(null);
    } catch {
      setCopied(null);
    }
  }

  function toggleScope(scope: string) {
    setForm((prev) => ({
      ...prev,
      scopes: prev.scopes.includes(scope) ? prev.scopes.filter((s) => s !== scope) : [...prev.scopes, scope],
    }));
  }

  function createKey() {
    const random = Array.from({ length: 32 }, () => "0123456789abcdef"[Math.floor(Math.random() * 16)]).join("");
    const expiry = form.expiry === "never" ? null : new Date(Date.now() + Number(form.expiry) * 86400000).toISOString();
    const key: ApiKey = {
      id: `key-${Date.now()}`,
      name: form.name.trim() || "untitled-key",
      prefix: `yve_live_${random.slice(0, 4)}`,
      scopes: form.scopes.length > 0 ? form.scopes : ["vms:read"],
      createdAt: new Date().toISOString(),
      lastUsed: null,
      expiresAt: expiry,
      active: true,
      createdBy: "admin",
    };
    setKeys((prev) => [key, ...prev]);
    setNewSecret(`yve_live_${random}`);
    setShowCreate(false);
    setForm({ name: "", scopes: ["vms:read"], expiry: "90" });
  }

  function revokeKey() {
    if (!revokeTarget) return;
    setKeys((prev) => prev.map((k) => (k.id === revokeTarget.id ? { ...k, active: false } : k)));
    setRevokeTarget(null);
  }

  if (loading && keys.length === 0) {
    return (
      <AppShell>
        <LoadingState text="Loading API catalog..." />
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

  const endpointColumns: Column<ApiEndpoint>[] = [
    {
      key: "method",
      header: "Method",
      sortable: true,
      className: "w-24",
      render: (e) => <SoftBadge tone={METHOD_TONE[e.method]} className="font-mono">{e.method}</SoftBadge>,
    },
    { key: "path", header: "Path", sortable: true, render: (e) => <span className="font-mono text-xs text-slate-700">{e.path}</span> },
    { key: "description", header: "Description", sortable: true, render: (e) => <span className="text-slate-600">{truncate(e.description, 60)}</span> },
    { key: "auth", header: "Auth", sortable: true, render: (e) => <span className="text-xs text-slate-500">{e.auth}</span> },
    { key: "version", header: "Version", sortable: true, className: "w-20", render: (e) => <span className="text-xs text-slate-400">{e.version}</span> },
  ];

  const keyColumns: Column<ApiKey>[] = [
    {
      key: "name",
      header: "Key",
      sortable: true,
      render: (k) => (
        <div>
          <div className="font-medium text-slate-900">{k.name}</div>
          <div className="font-mono text-[11px] text-slate-400">{k.prefix}••••••••</div>
        </div>
      ),
    },
    {
      key: "scopes",
      header: "Scopes",
      render: (k) => (
        <div className="flex max-w-xs flex-wrap gap-1">
          {k.scopes.map((s) => <SoftBadge key={s} tone="slate">{s}</SoftBadge>)}
        </div>
      ),
    },
    { key: "createdAt", header: "Created", sortable: true, render: (k) => <span className="text-xs text-slate-500">{formatDate(k.createdAt)}</span> },
    { key: "lastUsed", header: "Last used", sortable: true, render: (k) => <span className="text-xs text-slate-500">{formatDateTime(k.lastUsed)}</span> },
    {
      key: "active",
      header: "Status",
      sortable: true,
      className: "w-24",
      render: (k) => <SoftBadge tone={k.active ? "green" : "slate"}>{k.active ? "Active" : "Revoked"}</SoftBadge>,
    },
    {
      key: "actions",
      header: "",
      className: "w-24 text-right",
      render: (k) => (
        <button
          onClick={() => setRevokeTarget(k)}
          disabled={!k.active}
          className="inline-flex items-center gap-1 rounded-lg border px-2 py-1 text-xs font-medium text-slate-500 transition hover:border-red-200 hover:bg-red-50 hover:text-red-600 disabled:cursor-not-allowed disabled:opacity-30"
        >
          <Trash2 className="h-3.5 w-3.5" /> Revoke
        </button>
      ),
    },
  ];

  return (
    <AppShell>
      <PageHeader
        title="API Management"
        subtitle="REST endpoints, authentication tokens and integration access"
        actions={
          <button
            onClick={() => setShowCreate(true)}
            className="flex items-center gap-1.5 rounded-lg bg-blue-600 px-3 py-1.5 text-sm font-medium text-white transition hover:bg-blue-700"
          >
            <Plus className="h-4 w-4" /> Create API key
          </button>
        }
      />

      <div className="mb-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <MetricCard label="Endpoints" value={endpoints.length} sub="Version v1" icon={<Code2 className="h-4 w-4" />} />
        <MetricCard label="Active keys" value={activeKeys} sub={`${keys.length} total issued`} icon={<KeyRound className="h-4 w-4" />} />
        <MetricCard label="Requests (24h)" value="128.4k" sub="+9.2% vs. yesterday" icon={<Terminal className="h-4 w-4" />} />
        <MetricCard label="Error rate" value="0.04%" sub="Within SLO" icon={<ShieldCheck className="h-4 w-4" />} />
      </div>

      <Card
        title="Base URL"
        subtitle="Use this endpoint for all v1 integrations"
        className="mb-4"
        actions={<BookOpen className="h-4 w-4 text-slate-400" />}
      >
        <div className="flex flex-col gap-2 sm:flex-row">
          <code className="flex-1 overflow-x-auto rounded-lg border bg-slate-50 px-3 py-2 font-mono text-xs text-slate-700">
            {API_BASE_URL}
          </code>
          <button
            onClick={() => copy(API_BASE_URL, "base")}
            className="inline-flex items-center justify-center gap-1.5 rounded-lg border bg-white px-3 py-2 text-sm font-medium text-slate-600 hover:bg-slate-50"
          >
            {copied === "base" ? <Check className="h-4 w-4 text-green-600" /> : <Copy className="h-4 w-4" />}
            {copied === "base" ? "Copied" : "Copy"}
          </button>
        </div>
        <p className="mt-2 text-xs text-slate-400">
          Authenticate with <span className="font-mono text-slate-500">Authorization: Bearer &lt;token&gt;</span>. All responses are JSON encoded.
        </p>
      </Card>

      {newSecret && (
        <div className="mb-4 rounded-lg border border-green-200 bg-green-50 p-4">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <div className="text-sm font-semibold text-green-800">New API key created</div>
              <p className="mt-0.5 text-xs text-green-700">Copy this secret now. It will not be shown again.</p>
              <code className="mt-2 block overflow-x-auto rounded border border-green-200 bg-white px-2 py-1.5 font-mono text-xs text-slate-700">
                {newSecret}
              </code>
            </div>
            <div className="flex shrink-0 gap-2">
              <button
                onClick={() => copy(newSecret, "secret")}
                className="inline-flex items-center gap-1 rounded-lg border border-green-300 bg-white px-2.5 py-1.5 text-xs font-medium text-green-700 hover:bg-green-100"
              >
                {copied === "secret" ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                {copied === "secret" ? "Copied" : "Copy"}
              </button>
              <button onClick={() => setNewSecret(null)} className="rounded-lg px-2 py-1.5 text-xs font-medium text-green-700 hover:bg-green-100">
                Dismiss
              </button>
            </div>
          </div>
        </div>
      )}

      <div className="grid gap-4 xl:grid-cols-2">
        <Card
          title="API keys"
          subtitle={`${keys.length} credentials`}
          bodyClassName="p-0"
        >
          <div className="p-4">
            {keys.length === 0 ? (
              <EmptyState icon={KeyRound} title="No API keys" description="Create a key to integrate external systems." />
            ) : (
              <DataTable columns={keyColumns} data={keys} pageSize={5} emptyMessage="No API keys found" />
            )}
          </div>
        </Card>

        <Card
          title="Endpoint reference"
          subtitle={`${filteredEndpoints.length} of ${endpoints.length} endpoints`}
          actions={<SearchInput value={query} onChange={setQuery} placeholder="Search endpoints…" />}
          bodyClassName="p-0"
        >
          <div className="flex flex-wrap gap-2 border-b px-4 py-3">
            {METHODS.map((m) => (
              <FilterChip key={m} active={method === m} onClick={() => setMethod(m)} count={methodCounts[m]}>
                {m === "all" ? "All" : m}
              </FilterChip>
            ))}
          </div>
          <div className="p-4">
            {endpoints.length === 0 ? (
              <EmptyState icon={Braces} title="No endpoints" description="The API catalog is empty." />
            ) : (
              <DataTable columns={endpointColumns} data={filteredEndpoints} pageSize={8} emptyMessage="No endpoints match the current filters" />
            )}
          </div>
        </Card>
      </div>

      <Modal
        open={showCreate}
        title="Create API key"
        description="Scope the credential to the minimum required access"
        onClose={() => setShowCreate(false)}
        footer={
          <>
            <button onClick={() => setShowCreate(false)} className="rounded-lg border px-4 py-2 text-sm font-medium hover:bg-slate-50">Cancel</button>
            <button onClick={createKey} className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700">Create key</button>
          </>
        }
      >
        <div className="space-y-4">
          <Field label="Key name">
            <input className={inputClass} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="terraform-ci" />
          </Field>
          <Field label="Expiry">
            <select className={selectClass} value={form.expiry} onChange={(e) => setForm({ ...form, expiry: e.target.value })}>
              <option value="30">30 days</option>
              <option value="90">90 days</option>
              <option value="180">180 days</option>
              <option value="365">1 year</option>
              <option value="never">Never</option>
            </select>
          </Field>
          <div>
            <div className="mb-1 text-xs font-medium text-slate-600">Scopes</div>
            <div className="grid grid-cols-2 gap-2">
              {ALL_SCOPES.map((scope) => {
                const checked = form.scopes.includes(scope);
                return (
                  <button
                    key={scope}
                    type="button"
                    onClick={() => toggleScope(scope)}
                    className={cn(
                      "flex items-center gap-2 rounded-lg border px-2.5 py-2 text-left font-mono text-xs transition",
                      checked ? "border-blue-500 bg-blue-50 text-blue-700" : "border-slate-200 text-slate-600 hover:bg-slate-50"
                    )}
                  >
                    <span className={cn("flex h-3.5 w-3.5 items-center justify-center rounded border", checked ? "border-blue-600 bg-blue-600 text-white" : "border-slate-300")}>
                      {checked && <Check className="h-2.5 w-2.5" />}
                    </span>
                    {scope}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </Modal>

      <ConfirmationDialog
        open={revokeTarget !== null}
        title="Revoke API key"
        message={`Revoke ${revokeTarget?.name ?? "this key"}? Integrations using it will immediately lose access.`}
        confirmLabel="Revoke key"
        variant="danger"
        onConfirm={revokeKey}
        onCancel={() => setRevokeTarget(null)}
      />
    </AppShell>
  );
}

export default function ApiPage() {
  return <ApiContent />;
}