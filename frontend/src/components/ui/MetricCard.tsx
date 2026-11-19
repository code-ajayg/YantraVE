import { cn } from "@/lib/utils";

export function MetricCard({
  label, value, sub, trend, icon, className,
}: {
  label: string;
  value: string | number;
  sub?: string;
  trend?: { value: string; positive?: boolean };
  icon?: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("rounded-lg border border-border bg-surface p-4 shadow-sm", className)}>
      <div className="flex items-center justify-between">
        <span className="text-xs font-medium uppercase tracking-wider text-text-muted">{label}</span>
        {icon && <span className="text-text-subtle">{icon}</span>}
      </div>
      <div className="mt-2 flex items-baseline gap-2">
        <span className="text-2xl font-semibold tracking-tight text-text">{value}</span>
        {trend && (
          <span className={cn(
            "text-xs font-medium",
            trend.positive ? "text-success" : "text-danger"
          )}>
            {trend.value}
          </span>
        )}
      </div>
      {sub && <p className="mt-1 text-xs text-text-muted">{sub}</p>}
    </div>
  );
}
