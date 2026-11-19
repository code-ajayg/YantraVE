"use client";

import { useEffect, useState } from "react";
import { Download, ShieldCheck, Clock } from "lucide-react";

interface IsoEntry {
  id: string;
  filename: string;
  version: string;
  channel: "latest" | "stable" | "beta" | "deprecated";
  sizeBytes: number;
  sizeGiB: number;
  downloadUrl: string;
  state: "latest" | "beta";
}

const CHANNEL_BADGE: Record<string, string> = {
  latest: "bg-green-100 text-green-700 border-green-200",
  stable: "bg-blue-100 text-blue-700 border-blue-200",
  beta: "bg-amber-100 text-amber-700 border-amber-200",
  deprecated: "bg-slate-100 text-slate-500 border-slate-200",
};

const cn = (...classes: (string | undefined | null | boolean)[]) =>
  classes.filter(Boolean).join(" ");

function formatSize(bytes: number) {
  const giB = bytes / (1024 * 1024 * 1024);
  return giB >= 1024 ? `${(giB / 1024).toFixed(1)} TiB` : `${giB.toFixed(2)} GiB`;
}

export default function DownloadsPage() {
  const [isos, setIsos] = useState<IsoEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const res = await fetch("/isos.json");
        if (!res.ok) throw new Error("Failed to load ISO index");
        const data = (await res.json()) as IsoEntry[];
        if (active) {
          setIsos(data);
          setLoading(false);
        }
      } catch {
        if (active) {
          setError("Failed to load ISO list");
          setLoading(false);
        }
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  const latest = isos.find((i) => i.channel === "latest");

  return (
    <div className="space-y-8">
      {/* Hero */}
      <div className="rounded-xl border border-[#d0cdc6] bg-[#ffffff] p-8 md:p-12 shadow-sm">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div>
            <div className="flex items-center gap-3">
              <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-blue-600 text-white">
                <Download className="h-6 w-6" />
              </div>
              <div>
                <h1 className="text-2xl font-semibold tracking-tight">Download ItyantraVE</h1>
                <p className="text-slate-600">
                  Get the latest ItyantraVE installer ISO.
                </p>
              </div>
            </div>
            {latest && (
              <p className="mt-3 text-sm text-slate-500">
                Current release: <span className="font-medium text-blue-600">v{latest.version}</span>
              </p>
            )}
          </div>
          {latest && (
            <a
              href={latest.downloadUrl}
              className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-5 py-3 text-sm font-semibold text-white shadow-md hover:bg-blue-700 transition"
            >
              <Download className="h-4 w-4" />
              Download v{latest.version}
            </a>
          )}
        </div>
      </div>

      {/* ISOs */}
      <div className="rounded-xl border border-[#d0cdc6] bg-[#ffffff] shadow-sm overflow-hidden">
        <div className="border-b border-[#d0cdc6] bg-[#faf9f6] px-6 py-4">
          <h2 className="text-sm font-semibold tracking-tight text-slate-900">Installer ISOs</h2>
          <p className="mt-0.5 text-xs text-slate-500">
            Select an ISO to download. Checksums are SHA-256.
          </p>
        </div>
        <div className="overflow-x-auto border-b border-[#e2e0db]">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b text-xs text-slate-500 uppercase">
                <th className="px-6 py-4 font-medium">ISO File</th>
                <th className="px-6 py-4 font-medium text-center">Version</th>
                <th className="px-6 py-4 font-medium text-center">Channel</th>
                <th className="px-6 py-4 font-medium text-center">Size</th>
                <th className="px-6 py-4 font-medium text-right">Download</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#e2e0db]">
              {loading ? (
                <tr>
                  <td colSpan={5} className="px-6 py-12 text-center text-slate-500">
                    <Clock className="h-4 w-4 animate-spin" /> Loading…
                  </td>
                </tr>
              ) : error ? (
                <tr>
                  <td colSpan={5} className="px-6 py-12 text-center text-slate-500">
                    {error}
                  </td>
                </tr>
              ) : isos.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-6 py-12 text-center text-slate-500">
                    No ISOs available.
                  </td>
                </tr>
              ) : (
                isos.map((iso) => (
                  <tr key={iso.id} className="hover:bg-[#faf9f6] transition-colors">
                    <td className="px-6 py-4">
                      <div className="font-medium text-slate-900">{iso.filename}</div>
                    </td>
                    <td className="px-6 py-4 text-center text-sm font-medium text-slate-700 font-mono">
                      v{iso.version}
                    </td>
                    <td className="px-6 py-4 text-center">
                      <span
                        className={cn(
                          "inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-[10px] font-medium",
                          CHANNEL_BADGE[iso.channel]
                        )}
                      >
                        {iso.channel.charAt(0).toUpperCase() + iso.channel.slice(1)}
                      </span>
                    </td>
                    <td className="px-6 py-4 text-center text-sm text-slate-600 font-mono">
                      {formatSize(iso.sizeBytes)}
                    </td>
                    <td className="px-6 py-4 text-right">
                      <a
                        href={iso.downloadUrl}
                        className={cn(
                          "inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition",
                          iso.channel === "beta"
                            ? "border-amber-200 bg-amber-50 text-amber-700 hover:bg-amber-100"
                            : "border-[#d0cdc6] bg-[#ffffff] text-slate-700 hover:bg-[#faf9f6]",
                          iso.channel === "deprecated" && "opacity-60"
                        )}
                      >
                        <Download className="h-3 w-3" />
                        {iso.channel === "beta" ? "Download Beta" : "Download ISO"}
                      </a>
                      {iso.channel === "latest" && (
                        <span className="ml-1 text-[10px] text-slate-400">Recommended</span>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
        <div className="border-t border-[#e2e0db] bg-[#faf9f6] px-6 py-3">
          <p className="text-xs text-slate-500">
            ISOs are served directly from the ItyantraVE package repository.
          </p>
        </div>
      </div>

      {/* Latest checksum */}
      {latest && (
        <div className="rounded-xl border border-[#d0cdc6] bg-[#ffffff] p-6 shadow-sm">
          <h2 className="text-sm font-semibold uppercase tracking-wider text-slate-500 mb-4">
            Latest Checksum (v{latest.version})
          </h2>
          <div className="flex items-center gap-3 p-3 rounded-lg bg-[#faf9f6] border border-[#e2e0db] font-mono text-xs text-slate-700 break-all">
            <ShieldCheck className="h-3 w-3 text-blue-600" />
            <span>sha256:verify-after-download</span>
            <a
              href={latest.downloadUrl + ".sha256"}
              className="ml-auto text-sm text-blue-600 hover:text-blue-700"
              download
            >
              Download .sha256
            </a>
          </div>
        </div>
      )}
    </div>
  );
}
