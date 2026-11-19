"use client";

import { useMemo, useState } from "react";
import { AppShell } from "@/components/layout/AppShell";
import { PageHeader } from "@/components/ui/PageHeader";
import { MetricCard } from "@/components/ui/MetricCard";
import { DataTable, type Column } from "@/components/ui/DataTable";
import { EmptyState, LoadingState, ErrorState } from "@/components/ui/States";
import { Card, Field, Modal, SoftBadge, Toggle, inputClass, selectClass } from "@/components/ui/Primitives";
import { ConfirmationDialog } from "@/components/ui/ConfirmationDialog";
import { mockUsers } from "@/lib/mock-data";
import type { User } from "@/lib/types";
import { delay, useAsyncData } from "@/lib/use-async-data";
import { formatDateTime } from "@/lib/utils";
import {
  UserPlus, Users, ShieldCheck, ShieldAlert, Trash2, KeyRound, Mail,
} from "lucide-react";

const ROLE_TONE: Record<string, "purple" | "blue" | "slate" | "green"> = {
  Admin: "purple",
  Operator: "blue",
  Viewer: "slate",
  Auditor: "green",
};

const ROLES = ["Admin", "Operator", "Viewer", "Auditor"];

export function UsersContent() {
  const [users, setUsers] = useState<User[]>([]);
  const { loading, error, reload } = useAsyncData(() => delay(mockUsers), "users", setUsers);
  const [showAdd, setShowAdd] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<User | null>(null);
  const [form, setForm] = useState({ name: "", email: "", role: "Operator", mfaEnabled: false });

  const stats = useMemo(() => {
    const admins = users.filter((u) => u.role === "Admin").length;
    const mfa = users.filter((u) => u.mfaEnabled).length;
    return {
      total: users.length,
      admins,
      mfa,
      coverage: users.length === 0 ? 0 : Math.round((mfa / users.length) * 100),
    };
  }, [users]);

  function addUser() {
    if (!form.name.trim() || !form.email.trim()) return;
    const username = form.email.split("@")[0].toLowerCase().replace(/[^a-z0-9._-]/g, "");
    const newUser: User = {
      id: `u-${Date.now()}`,
      username: username || `user-${users.length + 1}`,
      name: form.name.trim(),
      email: form.email.trim(),
      role: form.role,
      lastLogin: "",
      mfaEnabled: form.mfaEnabled,
    };
    setUsers((prev) => [...prev, newUser]);
    setForm({ name: "", email: "", role: "Operator", mfaEnabled: false });
    setShowAdd(false);
  }

  function removeUser() {
    if (!deleteTarget) return;
    setUsers((prev) => prev.filter((u) => u.id !== deleteTarget.id));
    setDeleteTarget(null);
  }

  if (loading && users.length === 0) {
    return (
      <AppShell>
        <LoadingState text="Loading users..." />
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

  const columns: Column<User>[] = [
    {
      key: "name",
      header: "User",
      sortable: true,
      render: (u) => (
        <div className="flex items-center gap-3">
          <span className="flex h-8 w-8 items-center justify-center rounded-full bg-slate-100 text-xs font-semibold text-slate-600">
            {u.name.slice(0, 2).toUpperCase()}
          </span>
          <div>
            <div className="font-medium text-slate-900">{u.name}</div>
            <div className="text-xs text-slate-400">@{u.username}</div>
          </div>
        </div>
      ),
    },
    { key: "email", header: "Email", sortable: true, render: (u) => <span className="text-slate-600">{u.email}</span> },
    {
      key: "role",
      header: "Role",
      sortable: true,
      className: "w-28",
      render: (u) => <SoftBadge tone={ROLE_TONE[u.role] ?? "slate"}>{u.role}</SoftBadge>,
    },
    {
      key: "mfaEnabled",
      header: "MFA",
      sortable: true,
      className: "w-28",
      render: (u) =>
        u.mfaEnabled ? (
          <span className="inline-flex items-center gap-1 text-xs font-medium text-green-600">
            <ShieldCheck className="h-3.5 w-3.5" /> Enabled
          </span>
        ) : (
          <span className="inline-flex items-center gap-1 text-xs font-medium text-red-500">
            <ShieldAlert className="h-3.5 w-3.5" /> Disabled
          </span>
        ),
    },
    { key: "lastLogin", header: "Last login", sortable: true, render: (u) => <span className="text-xs text-slate-500">{formatDateTime(u.lastLogin)}</span> },
    {
      key: "actions",
      header: "",
      className: "w-20 text-right",
      render: (u) => (
        <button
          onClick={() => setDeleteTarget(u)}
          disabled={u.role === "Admin"}
          title={u.role === "Admin" ? "The primary administrator cannot be removed" : "Remove user"}
          className="inline-flex items-center gap-1 rounded-lg border px-2 py-1 text-xs font-medium text-slate-500 transition hover:border-red-200 hover:bg-red-50 hover:text-red-600 disabled:cursor-not-allowed disabled:opacity-30"
        >
          <Trash2 className="h-3.5 w-3.5" />
        </button>
      ),
    },
  ];

  return (
    <AppShell>
      <PageHeader
        title="Users & Roles"
        subtitle="Operator accounts, role assignments and authentication posture"
        actions={
          <button
            onClick={() => setShowAdd(true)}
            className="flex items-center gap-1.5 rounded-lg bg-blue-600 px-3 py-1.5 text-sm font-medium text-white transition hover:bg-blue-700"
          >
            <UserPlus className="h-4 w-4" /> Add user
          </button>
        }
      />

      <div className="mb-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <MetricCard label="Total users" value={stats.total} sub="Active accounts" icon={<Users className="h-4 w-4" />} />
        <MetricCard label="Administrators" value={stats.admins} sub="Full platform access" icon={<KeyRound className="h-4 w-4" />} />
        <MetricCard label="MFA coverage" value={`${stats.coverage}%`} sub={`${stats.mfa} of ${stats.total} users`} icon={<ShieldCheck className="h-4 w-4" />} />
        <MetricCard label="Roles defined" value={ROLES.length} sub="RBAC policy" icon={<ShieldAlert className="h-4 w-4" />} />
      </div>

      <Card
        title="User accounts"
        subtitle={`${users.length} accounts`}
        className="mb-4"
        bodyClassName="p-0"
      >
        <div className="p-4">
          {users.length === 0 ? (
            <EmptyState icon={Users} title="No users" description="Create the first operator account to get started." />
          ) : (
            <DataTable columns={columns} data={users} pageSize={8} emptyMessage="No users found" />
          )}
        </div>
      </Card>

      <Card title="Role permissions" subtitle="Effective capabilities per role" bodyClassName="p-0">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b bg-slate-50/80 text-left text-xs font-semibold uppercase tracking-wider text-slate-500">
                <th className="px-4 py-3">Capability</th>
                {ROLES.map((r) => <th key={r} className="px-4 py-3 text-center">{r}</th>)}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {[
                { capability: "View infrastructure", allow: ["Admin", "Operator", "Viewer", "Auditor"] },
                { capability: "Manage virtual machines", allow: ["Admin", "Operator"] },
                { capability: "Migrate workloads", allow: ["Admin", "Operator"] },
                { capability: "Manage users and roles", allow: ["Admin"] },
                { capability: "Modify security settings", allow: ["Admin"] },
                { capability: "Export audit logs", allow: ["Admin", "Auditor"] },
              ].map((row) => (
                <tr key={row.capability}>
                  <td className="px-4 py-2.5 text-slate-700">{row.capability}</td>
                  {ROLES.map((r) => (
                    <td key={r} className="px-4 py-2.5 text-center">
                      {row.allow.includes(r) ? (
                        <ShieldCheck className="mx-auto h-4 w-4 text-green-500" />
                      ) : (
                        <span className="text-slate-300">—</span>
                      )}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      <Modal
        open={showAdd}
        title="Add user"
        description="Provision a new operator account"
        onClose={() => setShowAdd(false)}
        footer={
          <>
            <button onClick={() => setShowAdd(false)} className="rounded-lg border px-4 py-2 text-sm font-medium hover:bg-slate-50">Cancel</button>
            <button onClick={addUser} className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700">Create user</button>
          </>
        }
      >
        <form onSubmit={(e) => { e.preventDefault(); addUser(); }} className="space-y-4">
          <Field label="Full name">
            <input className={inputClass} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="Jane Doe" />
          </Field>
          <Field label="Email address" hint="Used for sign-in and notifications">
            <div className="relative">
              <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input className={`${inputClass} pl-9`} type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} placeholder="jane@ityantra.io" />
            </div>
          </Field>
          <Field label="Role">
            <select className={selectClass} value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value })}>
              {ROLES.map((r) => <option key={r} value={r}>{r}</option>)}
            </select>
          </Field>
          <div className="rounded-lg border bg-slate-50/60 p-3">
            <Toggle
              checked={form.mfaEnabled}
              onChange={(v) => setForm({ ...form, mfaEnabled: v })}
              label="Require multi-factor authentication"
              description="User must enrol a TOTP device at first sign-in"
            />
          </div>
        </form>
      </Modal>

      <ConfirmationDialog
        open={deleteTarget !== null}
        title="Remove user"
        message={`Permanently remove ${deleteTarget?.name ?? "this user"} from the platform? This action cannot be undone.`}
        confirmLabel="Remove user"
        variant="danger"
        onConfirm={removeUser}
        onCancel={() => setDeleteTarget(null)}
      />
    </AppShell>
  );
}

export default function UsersPage() {
  return <UsersContent />;
}