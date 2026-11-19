import { cn } from "@/lib/utils";

export function ResourceBar({
  label, value, max = 100, unit = "%", color = "blue",
}: {
  label: string;
  value: number;
  max?: number;
  unit?: string;
  color?: "blue" | "green" | "amber" | "red";
}) {
  const pct = Math.min(100, (value / max) * 100);
  const colorMap = {
    blue: "bg-primary",
    green: "bg-success",
    amber: "bg-warning",
    red: "bg-danger",
  };
  return (
    <div>
      <div className="mb-1 flex justify-between text-xs">
        <span className="text-text-muted">{label}</span>
        <span className="font-medium text-text">{Math.round(value)}{unit}</span>
      </div>
      <div className="h-1.5 overflow-hidden rounded-full bg-surface-elev">
        <div className={cn("h-full rounded-full transition-all", colorMap[color])} style={{ width: `${pct}%` }} />
      </div>
    </div>
  );
}
