"use client";

import { useMemo, useState } from "react";
import { AppShell } from "@/components/layout/AppShell";
import { PageHeader } from "@/components/ui/PageHeader";
import { MetricCard } from "@/components/ui/MetricCard";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { DataTable, type Column } from "@/components/ui/DataTable";
import { EmptyState, LoadingState, ErrorState } from "@/components/ui/States";
import { Card, Field, FilterChip, Modal, SoftBadge, inputClass, selectClass } from "@/components/ui/Primitives";
import { mockNodes, mockTemplates } from "@/lib/mock-data";
import type { Template } from "@/lib/types";
import { delay, useAsyncData } from "@/lib/use-async-data";
import { cn, formatDateTime, formatGiB } from "@/lib/utils";
import {
  Package, Plus, Cpu, MemoryStick, HardDrive, CheckCircle2, Layers, Boxes,
} from "lucide-react";

type FamilyFilter = "all" | Template["osFamily"];
const FAMILIES: FamilyFilter[] = ["all", "linux", "windows", "bsd"];

const FORMAT_TONE: Record<Template["format"], "blue" | "amber" | "purple"> = {
  qcow2: "blue",
  raw: "amber",
  vmdk: "purple",
};

export function TemplatesContent() {
  const [templates, setTemplates] = useState<Template[]>([]);
  const { loading, error, reload } = useAsyncData(() => delay(mockTemplates), "templates", setTemplates);
  const [family, setFamily] = useState<FamilyFilter>("all");
  const [target, setTarget] = useState<Template | null>(null);
  const [vmForm, setVmForm] = useState({ name: "", host: "", vcpus: 2, memoryMiB: 2048, diskGiB: 32 });
  const [queued, setQueued] = useState<string | null>(null);

  const filtered = useMemo(
    () => templates.filter((t) => family === "all" || t.osFamily === family),
    [templates, family]
  );

  const stats = useMemo(() => {
    const size = templates.reduce((sum, t) => sum + t.sizeGiB, 0);
    const instances = templates.reduce((sum, t) => sum + t.instances, 0);
    return {
      size,
      instances,
      ready: templates.filter((t) => t.state === "ready").length,
    };
  }, [templates]);

  function openInstantiate(template: Template) {
    const slug = template.name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");
    setTarget(template);
    setVmForm({
      name: `${slug}-01`,
      host: mockNodes.find((n) => n.state === "online")?.id ?? mockNodes[0].id,
      vcpus: template.vcpus,
      memoryMiB: template.memoryMiB,
      diskGiB: template.diskGiB,
    });
    setQueued(null);
  }

  function instantiate() {
    if (!target) return;
    const host = mockNodes.find((n) => n.id === vmForm.host);
    setQueued(`${vmForm.name || "new-vm"} is being instantiated on ${host?.name ?? vmForm.host}.`);
    setTarget(null);
  }

  if (loading && templates.length === 0) {
    return (
      <AppShell>
        <LoadingState text="Loading templates..." />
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

  const columns: Column<Template>[] = [
    {
      key: "name",
      header: "Template",
      sortable: true,
      render: (t) => (
        <div className="flex items-center gap-3">
          <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-slate-100 text-slate-500">
            <Package className="h-4 w-4" />
          </span>
          <div>
            <div className="font-medium text-slate-900">{t.name}</div>
            <div className="max-w-sm text-xs text-slate-400">{t.description}</div>
          </div>
        </div>
      ),
    },
    { key: "os", header: "Operating system", sortable: true, render: (t) => <span className="text-slate-600">{t.os} <span className="text-slate-400">{t.version}</span></span> },
    {
      key: "sizeGiB",
      header: "Image size",
      sortable: true,
      className: "w-28",
      render: (t) => <span className="text-slate-600">{formatGiB(t.sizeGiB)}</span>,
    },
    {
      key: "vcpus",
      header: "Default specs",
      sortable: true,
      className: "w-40",
      render: (t) => (
        <div className="flex items-center gap-3 text-xs text-slate-500">
          <span className="inline-flex items-center gap-1"><Cpu className="h-3 w-3" /> {t.vcpus}</span>
          <span className="inline-flex items-center gap-1"><MemoryStick className="h-3 w-3" /> {t.memoryMiB / 1024} GB</span>
          <span className="inline-flex items-center gap-1"><HardDrive className="h-3 w-3" /> {t.diskGiB} GB</span>
        </div>
      ),
    },
    { key: "format", header: "Format", sortable: true, className: "w-24", render: (t) => <SoftBadge tone={FORMAT_TONE[t.format]}>{t.format}</SoftBadge> },
    { key: "updatedAt", header: "Updated", sortable: true, render: (t) => <span className="text-xs text-slate-500">{formatDateTime(t.updatedAt)}</span> },
    { key: "state", header: "State", sortable: true, className: "w-28", render: (t) => <StatusBadge status={t.state} /> },
    {
      key: "actions",
      header: "",
      className: "w-32 text-right",
      render: (t) => (
        <button
          onClick={() => openInstantiate(t)}
          disabled={t.state !== "ready"}
          className="inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-xs font-medium text-slate-600 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
        >
          <Plus className="h-3.5 w-3.5" /> Instantiate
        </button>
      ),
    },
  ];

  return (
    <AppShell>
      <PageHeader
        title="Templates & Images"
        subtitle="Golden images for rapid, repeatable virtual machine provisioning"
        actions={
          <button className="flex items-center gap-1.5 rounded-lg bg-blue-600 px-3 py-1.5 text-sm font-medium text-white transition hover:bg-blue-700">
            <Plus className="h-4 w-4" /> Import template
          </button>
        }
      />

      {queued && (
        <div className="mb-4 flex items-center gap-2 rounded-lg border border-blue-200 bg-blue-50 px-4 py-2.5 text-sm text-blue-700">
          <CheckCircle2 className="h-4 w-4" /> {queued}
          <button onClick={() => setQueued(null)} className="ml-auto text-xs font-medium text-blue-600 hover:text-blue-800">Dismiss</button>
        </div>
      )}

      <div className="mb-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <MetricCard label="Templates" value={templates.length} sub={`${stats.ready} ready to deploy`} icon={<Package className="h-4 w-4" />} />
        <MetricCard label="Catalog size" value={formatGiB(stats.size)} sub="Deduplicated image storage" icon={<HardDrive className="h-4 w-4" />} />
        <MetricCard label="Instances" value={stats.instances} sub="VMs created from templates" icon={<Boxes className="h-4 w-4" />} />
        <MetricCard label="Sync state" value={templates.filter((t) => t.state === "syncing").length} sub="Images syncing from registry" icon={<Layers className="h-4 w-4" />} />
      </div>

      <Card
        title="Template catalog"
        subtitle={`${filtered.length} of ${templates.length} templates`}
        bodyClassName="p-0"
        actions={
          <div className="flex flex-wrap gap-2">
            {FAMILIES.map((f) => (
              <FilterChip key={f} active={family === f} onClick={() => setFamily(f)}>
                {f === "all" ? "All images" : f.charAt(0).toUpperCase() + f.slice(1)}
              </FilterChip>
            ))}
          </div>
        }
      >
        <div className="p-4">
          {templates.length === 0 ? (
            <EmptyState icon={Package} title="No templates" description="Import a golden image to start provisioning." />
          ) : (
            <DataTable columns={columns} data={filtered} pageSize={8} emptyMessage="No templates in this category" />
          )}
        </div>
      </Card>

      <Modal
        open={target !== null}
        title="Instantiate template"
        description={target ? `Create a virtual machine from ${target.name}` : undefined}
        onClose={() => setTarget(null)}
        footer={
          <>
            <button onClick={() => setTarget(null)} className="rounded-lg border px-4 py-2 text-sm font-medium hover:bg-slate-50">Cancel</button>
            <button onClick={instantiate} className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700">Create virtual machine</button>
          </>
        }
      >
        <div className="space-y-4">
          <Field label="Virtual machine name">
            <input className={inputClass} value={vmForm.name} onChange={(e) => setVmForm({ ...vmForm, name: e.target.value })} />
          </Field>
          <Field label="Target host">
            <select className={selectClass} value={vmForm.host} onChange={(e) => setVmForm({ ...vmForm, host: e.target.value })}>
              {mockNodes.map((n) => (
                <option key={n.id} value={n.id} disabled={n.state !== "online"}>
                  {n.name} · {n.cluster}{n.state !== "online" ? " (offline)" : ""}
                </option>
              ))}
            </select>
          </Field>
          <div className="grid grid-cols-3 gap-3">
            <Field label="vCPU">
              <input type="number" min={1} className={inputClass} value={vmForm.vcpus} onChange={(e) => setVmForm({ ...vmForm, vcpus: Number(e.target.value) })} />
            </Field>
            <Field label="Memory (MiB)">
              <input type="number" min={512} step={512} className={inputClass} value={vmForm.memoryMiB} onChange={(e) => setVmForm({ ...vmForm, memoryMiB: Number(e.target.value) })} />
            </Field>
            <Field label="Disk (GiB)">
              <input type="number" min={8} className={inputClass} value={vmForm.diskGiB} onChange={(e) => setVmForm({ ...vmForm, diskGiB: Number(e.target.value) })} />
            </Field>
          </div>
          <div className={cn(
            "rounded-lg border px-3 py-2 text-xs",
            target && target.sizeGiB > vmForm.diskGiB
              ? "border-amber-200 bg-amber-50 text-amber-700"
              : "border-slate-200 bg-slate-50 text-slate-500"
          )}>
            Template image is {target ? formatGiB(target.sizeGiB) : "—"}. Provisioning copies the image and applies cloud-init.
          </div>
        </div>
      </Modal>
    </AppShell>
  );
}

export default function TemplatesPage() {
  return <TemplatesContent />;
}