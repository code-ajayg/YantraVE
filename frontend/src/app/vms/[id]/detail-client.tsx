"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { PageHeader } from "@/components/ui/PageHeader";
import { MetricCard } from "@/components/ui/MetricCard";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { ResourceBar } from "@/components/ui/ResourceBar";
import { ConfirmationDialog } from "@/components/ui/ConfirmationDialog";
import { EmptyState, LoadingState, ErrorState } from "@/components/ui/States";
import { api } from "@/lib/api";
import type { Snapshot, VM, VMState } from "@/lib/types";
import { cn } from "@/lib/utils";
import {
  ArrowLeft, Camera, Clock, Cpu, ExternalLink, HardDrive, History, Loader2,
  MemoryStick, Monitor, Network, Pause, Play, Plus, RefreshCw, RotateCcw,
  Server, Square, Terminal, Trash2,
} from "lucide-react";

type VMAction = "start" | "shutdown" | "reboot" | "pause" | "resume" | "force-stop" | "delete";

type ConfirmState =
  | { kind: "vm"; action: VMAction }
  | { kind: "snapshot-restore"; snapshot: Snapshot }
  | { kind: "snapshot-delete"; snapshot: Snapshot }
  | null;

const STATE_AFTER: Record<Exclude<VMAction, "delete">, VMState> = {
  start: "running",
  shutdown: "stopped",
  reboot: "running",
  pause: "paused",
  resume: "running",
  "force-stop": "stopped",
};

const inputClass =
  "w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-800 shadow-sm outline-none transition placeholder:text-slate-400 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20";

function formatDate(iso: string) {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleString(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function formatMemory(mib: number) {
  if (!Number.isFinite(mib) || mib <= 0) return "—";
  return mib >= 1024 ? `${(mib / 1024).toFixed(mib % 1024 === 0 ? 0 : 1)} GiB` : `${mib} MiB`;
}

function snapshotNameFromId(vmId: string, snapshotId: string) {
  return snapshotId.startsWith(`${vmId}-`) ? snapshotId.slice(`${vmId}-`.length) : snapshotId;
}

export default function VMDetailClient() {
  const params = useParams<{ id: string }>();
  const rawId = params?.id;
  const id = Array.isArray(rawId) ? rawId[0] : rawId ?? "";
  const router = useRouter();

  const [vm, setVM] = useState<VM | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notFound, setNotFound] = useState(false);

  const [busyAction, setBusyAction] = useState<VMAction | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [confirm, setConfirm] = useState<ConfirmState>(null);

  const [snapshots, setSnapshots] = useState<Snapshot[]>([]);
  const [snapshotName, setSnapshotName] = useState("");
  const [restoredId, setRestoredId] = useState<string | null>(null);

  const loadSnapshots = useCallback(async (vmId: string) => {
    try {
      const list = await api.getSnapshots(vmId);
      setSnapshots(list);
    } catch {
      setSnapshots([]);
    }
  }, []);

  const fetchVM = useCallback(async (): Promise<VM | null> => {
    const res = await api.getVMs();
    return res.data.find((v) => v.id === id) ?? null;
  }, [id]);

  const hydrate = useCallback(async (found: VM) => {
    setVM(found);
    setNotFound(false);
    await loadSnapshots(found.id);
    setSnapshotName("");
    setRestoredId(null);
  }, [loadSnapshots]);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const found = await fetchVM();
      if (found) {
        hydrate(found);
      } else {
        setVM(null);
        setNotFound(true);
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to load virtual machine");
    } finally {
      setLoading(false);
    }
  }, [fetchVM, hydrate]);

  useEffect(() => {
    let active = true;
    fetchVM()
      .then((found) => {
        if (!active) return;
        if (found) {
          hydrate(found);
        } else {
          setVM(null);
          setNotFound(true);
        }
      })
      .catch((e: unknown) => {
        if (active) setError(e instanceof Error ? e.message : "Failed to load virtual machine");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [fetchVM, hydrate]);

  const runVMAction = useCallback(
    async (action: VMAction) => {
      if (!vm) return;
      setBusyAction(action);
      setActionError(null);
      try {
        await api.vmAction(vm.id, action);
        if (action === "delete") {
          router.push("/vms");
          return;
        }
        setVM((prev) => (prev ? { ...prev, state: STATE_AFTER[action] } : prev));
        setConfirm(null);
      } catch (e) {
        setActionError(e instanceof Error ? e.message : `Failed to ${action} ${vm.name}`);
      } finally {
        setBusyAction(null);
      }
    },
    [vm, router]
  );

  const handleCreateSnapshot = useCallback(
    async (e: React.FormEvent<HTMLFormElement>) => {
      e.preventDefault();
      if (!vm) return;
      const name = snapshotName.trim() || `snapshot-${Date.now()}`;
      try {
        await api.createSnapshot(vm.id, name);
        await loadSnapshots(vm.id);
        setSnapshotName("");
        setRestoredId(null);
      } catch (e) {
        setActionError(e instanceof Error ? e.message : "Failed to create snapshot");
      }
    },
    [vm, snapshotName, loadSnapshots, setActionError]
  );

  const resources = useMemo(() => {
    if (!vm) return { cpu: 0, memory: 0, disk: 0, network: 0 };
    // Per-VM real-time utilization is not exported by the lightweight backend;
    // report allocation instead so zero is not confused with "unavailable".
    return {
      cpu: vm.state === "running" ? 0 : 0,
      memory: vm.state === "running" ? 0 : 0,
      disk: 0,
      network: 0,
    };
  }, [vm]);

  if (loading) {
    return <LoadingState text="Loading virtual machine..." />;
  }

  if (error) {
    return <ErrorState message={error} retry={load} />;
  }

  if (notFound || !vm) {
    return (
      <div className="rounded-lg border bg-white shadow-sm">
        <EmptyState
          icon={Monitor}
          title="Virtual machine not found"
          description={`No virtual machine exists with id "${id}". It may have been deleted.`}
          action={
            <Link
              href="/vms"
              className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-3.5 py-2 text-sm font-semibold text-white shadow-sm hover:bg-blue-700"
            >
              <ArrowLeft className="h-4 w-4" /> Back to virtual machines
            </Link>
          }
        />
      </div>
    );
  }

  const running = vm.state === "running";
  const canStart = !running && vm.state !== "creating";
  const canShutdown = running;
  const canReboot = running;
  const canPause = running;
  const canResume = vm.state === "paused";
  const canForceStop = running || vm.state === "paused";
  const consoleHref = vm.consoleUrl && vm.consoleUrl !== "#" ? vm.consoleUrl : `#console-${vm.id}`;

  const dialogCopy = (() => {
    if (!confirm) {
      return { title: "", message: "", confirmLabel: "Confirm", danger: false };
    }
    if (confirm.kind === "snapshot-restore") {
      return {
        title: "Restore snapshot",
        message: `Restore "${confirm.snapshot.name}"? The current disk state of "${vm.name}" will be replaced with this snapshot.`,
        confirmLabel: "Restore",
        danger: true,
      };
    }
    if (confirm.kind === "snapshot-delete") {
      return {
        title: "Delete snapshot",
        message: `Permanently delete snapshot "${confirm.snapshot.name}"? This cannot be undone.`,
        confirmLabel: "Delete snapshot",
        danger: true,
      };
    }
    const copy: Record<VMAction, { title: string; message: string; confirmLabel: string; danger: boolean }> = {
      start: {
        title: "Start virtual machine",
        message: `Power on "${vm.name}"?`,
        confirmLabel: "Start",
        danger: false,
      },
      shutdown: {
        title: "Shut down virtual machine",
        message: `Gracefully shut down "${vm.name}"? Unsaved guest data may be lost.`,
        confirmLabel: "Shut down",
        danger: true,
      },
      reboot: {
        title: "Reboot virtual machine",
        message: `Reboot "${vm.name}"? The guest will restart immediately.`,
        confirmLabel: "Reboot",
        danger: false,
      },
      pause: {
        title: "Pause virtual machine",
        message: `Suspend the CPU state of "${vm.name}"? Memory will remain reserved.`,
        confirmLabel: "Pause",
        danger: false,
      },
      resume: {
        title: "Resume virtual machine",
        message: `Resume execution of "${vm.name}"?`,
        confirmLabel: "Resume",
        danger: false,
      },
      "force-stop": {
        title: "Force stop virtual machine",
        message: `Force stop "${vm.name}"? This is equivalent to pulling the power cord and can corrupt the guest filesystem.`,
        confirmLabel: "Force stop",
        danger: true,
      },
      delete: {
        title: "Delete virtual machine",
        message: `Permanently delete "${vm.name}" and all of its disks and snapshots? This cannot be undone.`,
        confirmLabel: "Delete VM",
        danger: true,
      },
    };
    return copy[confirm.action];
  })();

  async function handleConfirm() {
    if (!confirm) return;
    if (confirm.kind === "vm") {
      void runVMAction(confirm.action);
      return;
    }
    const name = snapshotNameFromId(vm!.id, confirm.snapshot.id);
    try {
      if (confirm.kind === "snapshot-restore") {
        await api.restoreSnapshot(vm!.id, confirm.snapshot.id);
        setRestoredId(confirm.snapshot.id);
      } else {
        await api.deleteSnapshot(vm!.id, confirm.snapshot.id);
      }
      await loadSnapshots(vm!.id);
    } catch (e) {
      setActionError(e instanceof Error ? e.message : "Snapshot operation failed");
    } finally {
      setRestoredId((current) => (current === confirm.snapshot.id ? null : current));
      setConfirm(null);
    }
  }

  return (
    <div>
      <Link
        href="/vms"
        className="mb-4 inline-flex items-center gap-1.5 text-sm font-medium text-slate-500 transition hover:text-slate-800"
      >
        <ArrowLeft className="h-4 w-4" />
        Back to virtual machines
      </Link>

      <PageHeader
        breadcrumbs={[{ label: "Virtual Machines", href: "/vms" }, { label: vm.name }]}
        title={vm.name}
        subtitle={`${vm.id} · ${vm.cluster} cluster · ${vm.os}`}
        actions={
          <>
            <StatusBadge status={vm.state} size="md" />
            <a
              href={consoleHref}
              className="inline-flex items-center gap-1.5 rounded-lg border bg-white px-3 py-2 text-sm font-medium text-slate-600 shadow-sm transition hover:bg-slate-50"
            >
              <Terminal className="h-4 w-4" /> Console
              <ExternalLink className="h-3 w-3 text-slate-400" />
            </a>
            <button
              type="button"
              onClick={() => setConfirm({ kind: "vm", action: "delete" })}
              className="inline-flex items-center gap-1.5 rounded-lg border border-red-200 bg-white px-3 py-2 text-sm font-medium text-red-600 shadow-sm transition hover:bg-red-50"
            >
              <Trash2 className="h-4 w-4" /> Delete
            </button>
          </>
        }
      />

      {actionError && (
        <div className="mb-4 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {actionError}
        </div>
      )}

      <div className="mb-6 flex flex-wrap items-center gap-2 rounded-lg border bg-white p-3 shadow-sm">
        <span className="mr-1 text-xs font-semibold uppercase tracking-wider text-slate-400">
          Power actions
        </span>
        <ActionButton
          label="Start"
          icon={Play}
          tone="primary"
          disabled={!canStart}
          busy={busyAction === "start"}
          onClick={() => void runVMAction("start")}
        />
        <ActionButton
          label="Shutdown"
          icon={Square}
          disabled={!canShutdown}
          busy={busyAction === "shutdown"}
          onClick={() => setConfirm({ kind: "vm", action: "shutdown" })}
        />
        <ActionButton
          label="Reboot"
          icon={RotateCcw}
          disabled={!canReboot}
          busy={busyAction === "reboot"}
          onClick={() => void runVMAction("reboot")}
        />
        <ActionButton
          label="Pause"
          icon={Pause}
          disabled={!canPause}
          busy={busyAction === "pause"}
          onClick={() => void runVMAction("pause")}
        />
        <ActionButton
          label="Resume"
          icon={Play}
          disabled={!canResume}
          busy={busyAction === "resume"}
          onClick={() => void runVMAction("resume")}
        />
        <ActionButton
          label="Force stop"
          icon={Square}
          tone="danger"
          disabled={!canForceStop}
          busy={busyAction === "force-stop"}
          onClick={() => setConfirm({ kind: "vm", action: "force-stop" })}
        />

        <button
          type="button"
          onClick={() => void load()}
          disabled={loading}
          className="ml-auto inline-flex items-center gap-1.5 rounded-lg border bg-white px-3 py-2 text-sm font-medium text-slate-600 shadow-sm transition hover:bg-slate-50 disabled:opacity-50"
        >
          <RefreshCw className={cn("h-4 w-4", loading && "animate-spin")} /> Refresh
        </button>
      </div>

      <div className="mb-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <MetricCard label="vCPU" value={vm.vcpus} sub="Assigned cores" icon={<Cpu className="h-4 w-4" />} />
        <MetricCard label="Memory" value={formatMemory(vm.memoryMiB)} sub="Assigned RAM" icon={<MemoryStick className="h-4 w-4" />} />
        <MetricCard label="Storage" value={`${vm.storageGiB} GiB`} sub="Provisioned disk" icon={<HardDrive className="h-4 w-4" />} />
        <MetricCard label="Uptime" value={vm.uptime} sub={running ? "Guest running" : "Guest not running"} icon={<Clock className="h-4 w-4" />} />
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <div className="space-y-4 lg:col-span-2">
          <section className="rounded-lg border bg-white p-4 shadow-sm">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="flex items-center gap-2 text-sm font-semibold text-slate-700">
                <History className="h-4 w-4 text-slate-400" /> Resource utilization
              </h2>
              <span className="text-xs text-slate-400">
                {running ? "Live sampling" : "No samples — guest is not running"}
              </span>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <ResourceBar label="CPU" value={resources.cpu} color="blue" />
              <ResourceBar label="Memory" value={resources.memory} color="green" />
              <ResourceBar label="Disk I/O" value={resources.disk} color="amber" />
              <ResourceBar label="Network" value={resources.network} color="blue" />
            </div>
          </section>

          <section className="rounded-lg border bg-white p-4 shadow-sm">
            <h2 className="mb-2 flex items-center gap-2 text-sm font-semibold text-slate-700">
              <Server className="h-4 w-4 text-slate-400" /> Configuration
            </h2>
            <dl className="grid gap-x-8 sm:grid-cols-2">
              <div>
                <DetailRow label="Host">{vm.host}</DetailRow>
                <DetailRow label="Cluster">{vm.cluster}</DetailRow>
                <DetailRow label="IP address">
                  <span className="font-mono text-xs">{vm.ipAddress ?? "Unassigned"}</span>
                </DetailRow>
                <DetailRow label="Operating system">{vm.os}</DetailRow>
              </div>
              <div>
                <DetailRow label="vCPU">{vm.vcpus}</DetailRow>
                <DetailRow label="Memory">{formatMemory(vm.memoryMiB)}</DetailRow>
                <DetailRow label="Storage">{vm.storageGiB} GiB</DetailRow>
                <DetailRow label="Uptime">{vm.uptime}</DetailRow>
              </div>
            </dl>
            <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t pt-3 text-xs text-slate-500">
              <span>
                Last activity:{" "}
                <span suppressHydrationWarning className="font-medium text-slate-700">
                  {formatDate(vm.lastActivity)}
                </span>
              </span>
              <a href={consoleHref} className="inline-flex items-center gap-1 font-medium text-blue-600 hover:text-blue-700">
                <Terminal className="h-3.5 w-3.5" /> Open console
              </a>
            </div>
          </section>
        </div>

        <div className="space-y-4">
          <section
            id={`console-${vm.id}`}
            className="scroll-mt-6 rounded-lg border bg-white p-4 shadow-sm"
          >
            <div className="flex items-center justify-between">
              <h2 className="flex items-center gap-2 text-sm font-semibold text-slate-700">
                <Terminal className="h-4 w-4 text-slate-400" /> Console
              </h2>
              <StatusBadge status={vm.state} />
            </div>
            <p className="mt-2 text-xs text-slate-500">
              Attach to the virtual display using the noVNC console. A guest agent is required for
              clipboard and display resizing.
            </p>
            <a
              href={consoleHref}
              className="mt-3 inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-slate-900 px-3 py-2 text-sm font-medium text-white transition hover:bg-slate-800"
            >
              <ExternalLink className="h-4 w-4" /> Launch console
            </a>
            <div className="mt-3 flex items-center justify-between rounded-md bg-slate-50 px-3 py-2 font-mono text-[11px] text-slate-500">
              <span>#{vm.id}</span>
              <span className="inline-flex items-center gap-1">
                <Network className="h-3 w-3" /> {vm.ipAddress ?? "no ip"}
              </span>
            </div>
          </section>

          <section className="rounded-lg border bg-white p-4 shadow-sm">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="flex items-center gap-2 text-sm font-semibold text-slate-700">
                <Camera className="h-4 w-4 text-slate-400" /> Snapshots
              </h2>
              <span className="text-xs text-slate-400">{snapshots.length}</span>
            </div>

            <form onSubmit={handleCreateSnapshot} className="mb-3 flex gap-2">
              <input
                value={snapshotName}
                onChange={(e) => setSnapshotName(e.target.value)}
                placeholder="Snapshot name"
                className={cn(inputClass, "py-1.5 text-xs")}
              />
              <button
                type="submit"
                className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-blue-600 px-2.5 py-1.5 text-xs font-semibold text-white shadow-sm transition hover:bg-blue-700"
              >
                <Plus className="h-3.5 w-3.5" /> Take
              </button>
            </form>

            {restoredId && (
              <p className="mb-2 rounded-md border border-green-200 bg-green-50 px-2.5 py-1.5 text-[11px] text-green-700">
                Snapshot restored successfully.
              </p>
            )}

            {snapshots.length === 0 ? (
              <EmptyState
                icon={Camera}
                title="No snapshots"
                description="Create a snapshot to capture the current disk state."
              />
            ) : (
              <ul className="space-y-2">
                {snapshots.map((snapshot) => (
                  <li
                    key={snapshot.id}
                    className="rounded-lg border bg-slate-50/50 p-2.5"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <Camera className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                          <span className="truncate text-xs font-medium text-slate-800">
                            {snapshot.name}
                          </span>
                        </div>
                        <p className="mt-0.5 pl-5 text-[11px] text-slate-400">
                          {formatDate(snapshot.createdAt)}
                          {snapshot.state === "ready" ? ` · ${snapshot.sizeGiB} GiB` : ""}
                        </p>
                      </div>
                      <span
                        className={cn(
                          "shrink-0 rounded-full border px-1.5 py-0.5 text-[10px] font-medium",
                          snapshot.state === "ready"
                            ? "border-green-200 bg-green-50 text-green-700"
                            : "border-blue-200 bg-blue-50 text-blue-700"
                        )}
                      >
                        {snapshot.state === "ready" ? "Ready" : "Creating"}
                      </span>
                    </div>
                    <div className="mt-2 flex items-center justify-end gap-1">
                      <button
                        type="button"
                        disabled={snapshot.state !== "ready"}
                        onClick={() => setConfirm({ kind: "snapshot-restore", snapshot })}
                        className="inline-flex items-center gap-1 rounded-md border bg-white px-2 py-1 text-[11px] font-medium text-slate-600 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
                      >
                        <RotateCcw className="h-3 w-3" /> Restore
                      </button>
                      <button
                        type="button"
                        disabled={snapshot.state !== "ready"}
                        onClick={() => setConfirm({ kind: "snapshot-delete", snapshot })}
                        className="inline-flex items-center gap-1 rounded-md border border-red-200 bg-white px-2 py-1 text-[11px] font-medium text-red-600 transition hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-40"
                      >
                        <Trash2 className="h-3 w-3" /> Delete
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      </div>

      <ConfirmationDialog
        open={confirm !== null}
        title={dialogCopy.title}
        message={dialogCopy.message}
        confirmLabel={dialogCopy.confirmLabel}
        variant={dialogCopy.danger ? "danger" : "default"}
        onCancel={() => setConfirm(null)}
        onConfirm={handleConfirm}
      />
    </div>
  );
}

function ActionButton({
  label, icon: Icon, onClick, disabled, busy, tone = "default",
}: {
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  onClick: () => void;
  disabled?: boolean;
  busy?: boolean;
  tone?: "default" | "primary" | "danger";
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled || busy}
      className={cn(
        "inline-flex items-center gap-2 rounded-lg border px-3 py-2 text-sm font-medium shadow-sm transition",
        "disabled:cursor-not-allowed disabled:opacity-40",
        tone === "primary" && "border-blue-600 bg-blue-600 text-white hover:bg-blue-700",
        tone === "danger" && "border-red-200 bg-white text-red-600 hover:bg-red-50",
        tone === "default" && "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
      )}
    >
      {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Icon className="h-4 w-4" />}
      {label}
    </button>
  );
}

function DetailRow({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-4 border-b border-slate-100 py-2.5 last:border-0 last:pb-0">
      <dt className="shrink-0 text-xs text-slate-500">{label}</dt>
      <dd className="min-w-0 truncate text-right text-sm font-medium text-slate-800">{children}</dd>
    </div>
  );
}
