import { CalendarClock, LineChart } from "lucide-react";

interface ResearchEmptyStateProps {
  label: string;
  title: string;
  description?: string;
  visual?: "chart" | "list";
}

export function ResearchEmptyState({
  label,
  title,
  description = "This section will be updated as the research is finalized.",
  visual = "list",
}: ResearchEmptyStateProps) {
  return (
    <div className="research-empty-state">
      <div className="research-empty-visual" aria-hidden="true">
        {visual === "chart" ? (
          <svg viewBox="0 0 600 130" className="h-full w-full">
            {[24, 56, 88, 120].map((y) => <path key={y} d={`M0 ${y}H600`} />)}
            {[0, 120, 240, 360, 480, 599].map((x) => <path key={x} d={`M${x} 0V130`} />)}
          </svg>
        ) : (
          <div className="grid h-full grid-cols-4 items-end gap-3 px-6 py-4">
            {[42, 72, 54, 88].map((height, index) => <span key={index} style={{ height: `${height}%` }} />)}
          </div>
        )}
      </div>
      <div className="relative flex min-h-48 flex-col items-start justify-center p-7 sm:p-9">
        {visual === "chart" ? <LineChart className="mb-5 size-5 text-signal" /> : <CalendarClock className="mb-5 size-5 text-signal" />}
        <p className="font-mono text-[0.625rem] uppercase tracking-[0.16em] text-signal">{label}</p>
        <h3 className="mt-3 max-w-lg font-serif text-2xl leading-snug sm:text-3xl">{title}</h3>
        <p className="mt-3 max-w-lg text-sm leading-6 text-muted-foreground">{description}</p>
      </div>
    </div>
  );
}
