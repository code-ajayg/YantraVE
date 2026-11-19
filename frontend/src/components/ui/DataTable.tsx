"use client";

import { useState, useMemo } from "react";
import { ChevronUp, ChevronDown, ChevronsUpDown } from "lucide-react";
import { cn } from "@/lib/utils";

export interface Column<T> {
  key: keyof T | string;
  header: string;
  sortable?: boolean;
  render?: (row: T) => React.ReactNode;
  className?: string;
}

export function DataTable<T extends object>({
  columns, data, pageSize = 10, onRowClick, emptyMessage = "No records found",
}: {
  columns: Column<T>[];
  data: T[];
  pageSize?: number;
  onRowClick?: (row: T) => void;
  emptyMessage?: string;
}) {
  const [page, setPage] = useState(0);
  const [sortKey, setSortKey] = useState<string | null>(null);
  const [sortDir, setSortDir] = useState<"asc" | "desc">("asc");

  const sorted = useMemo(() => {
    if (!sortKey) return data;
    return [...data].sort((a, b) => {
      const av = a[sortKey as keyof T];
      const bv = b[sortKey as keyof T];
      if (av === bv) return 0;
      const cmp = String(av) < String(bv) ? -1 : 1;
      return sortDir === "asc" ? cmp : -cmp;
    });
  }, [data, sortKey, sortDir]);

  const totalPages = Math.max(1, Math.ceil(sorted.length / pageSize));
  const paginated = sorted.slice(page * pageSize, (page + 1) * pageSize);

  function handleSort(key: string) {
    if (sortKey === key) {
      setSortDir(d => d === "asc" ? "desc" : "asc");
    } else {
      setSortKey(key);
      setSortDir("asc");
    }
  }

  return (
    <div className="overflow-hidden rounded-lg border border-border bg-surface shadow-sm">
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-border bg-surface-elev/80">
              {columns.map((col) => (
                <th key={String(col.key)} className={cn(
                  "px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider text-text-muted",
                  col.className
                )}>
                  {col.sortable ? (
                    <button onClick={() => handleSort(col.key as string)} className="inline-flex items-center gap-1 hover:text-text">
                      {col.header}
                      {sortKey === col.key ? (
                        sortDir === "asc" ? <ChevronUp className="h-3 w-3" /> : <ChevronDown className="h-3 w-3" />
                      ) : <ChevronsUpDown className="h-3 w-3 opacity-50" />}
                    </button>
                  ) : col.header}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {paginated.length === 0 ? (
              <tr><td colSpan={columns.length} className="px-4 py-8 text-center text-text-muted">{emptyMessage}</td></tr>
            ) : paginated.map((row, i) => (
              <tr key={i} className={cn("hover:bg-surface-elev/60", onRowClick && "cursor-pointer")} onClick={() => onRowClick?.(row)}>
                {columns.map((col) => (
                  <td key={String(col.key)} className={cn("px-4 py-3", col.className)}>
                    {col.render ? col.render(row) : String(row[col.key as keyof T] ?? "—")}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="flex items-center justify-between border-t border-border bg-surface-elev/50 px-4 py-3">
        <span className="text-xs text-text-muted">Showing {paginated.length} of {sorted.length}</span>
        <div className="flex gap-1">
          <button disabled={page === 0} onClick={() => setPage(p => p - 1)} className="rounded border border-border px-2 py-1 text-xs disabled:opacity-40 hover:bg-surface-elev">Prev</button>
          <span className="px-2 py-1 text-xs text-text-muted">{page + 1} / {totalPages}</span>
          <button disabled={page >= totalPages - 1} onClick={() => setPage(p => p + 1)} className="rounded border border-border px-2 py-1 text-xs disabled:opacity-40 hover:bg-surface-elev">Next</button>
        </div>
      </div>
    </div>
  );
}
