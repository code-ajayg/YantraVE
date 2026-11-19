import { Inbox, AlertCircle, Loader2 } from "lucide-react";

export function EmptyState({ icon: Icon = Inbox, title, description, action }: {
  icon?: React.ComponentType<{ className?: string }>;
  title: string;
  description?: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col items-center justify-center py-12 text-center">
      <Icon className="mb-3 h-10 w-10 text-text-muted" />
      <h3 className="text-sm font-semibold text-text">{title}</h3>
      {description && <p className="mt-1 max-w-xs text-sm text-text-subtle">{description}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

export function LoadingState({ text = "Loading..." }: { text?: string }) {
  return (
    <div className="flex items-center justify-center py-12">
      <Loader2 className="h-6 w-6 animate-spin text-primary" />
      <span className="ml-3 text-sm text-text-muted">{text}</span>
    </div>
  );
}

export function ErrorState({ message, retry }: { message: string; retry?: () => void }) {
  return (
    <div className="flex flex-col items-center justify-center py-12 text-center">
      <AlertCircle className="mb-3 h-10 w-10 text-danger" />
      <h3 className="text-sm font-semibold text-text">Something went wrong</h3>
      <p className="mt-1 text-sm text-text-muted">{message}</p>
      {retry && <button onClick={retry} className="mt-4 rounded-lg border border-border px-4 py-2 text-sm font-medium text-text hover:bg-surface-elev dark:hover:bg-surface-elev">Retry</button>}
    </div>
  );
}
