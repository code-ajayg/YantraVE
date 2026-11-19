import { cn } from "@/lib/utils";
import { X } from "lucide-react";

export function ConfirmationDialog({
  open, title, message, confirmLabel = "Confirm", cancelLabel = "Cancel",
  variant = "default", onConfirm, onCancel,
}: {
  open: boolean;
  title: string;
  message: string;
  confirmLabel?: string;
  cancelLabel?: string;
  variant?: "default" | "danger";
  onConfirm: () => void;
  onCancel: () => void;
}) {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm">
      <div className="w-full max-w-md rounded-xl bg-surface p-6 shadow-xl border border-border">
        <div className="mb-4 flex items-start justify-between">
          <h3 className="text-lg font-semibold text-text">{title}</h3>
          <button onClick={onCancel} className="text-text-subtle hover:text-text"><X className="h-5 w-5" /></button>
        </div>
        <p className="mb-6 text-sm text-text-muted">{message}</p>
        <div className="flex justify-end gap-3">
          <button onClick={onCancel} className="rounded-lg border border-border px-4 py-2 text-sm font-medium text-text hover:bg-surface-elev dark:hover:bg-surface-elev">{cancelLabel}</button>
          <button onClick={onConfirm} className={cn(
            "rounded-lg px-4 py-2 text-sm font-medium text-white",
            variant === "danger" ? "bg-red-600 hover:bg-red-700" : "bg-primary hover:bg-primary-hover"
          )}>{confirmLabel}</button>
        </div>
      </div>
    </div>
  );
}
