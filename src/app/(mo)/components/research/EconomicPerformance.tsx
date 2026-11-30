import { useId, useState } from "react";
import { Info } from "lucide-react";
import type { PerformanceMetric } from "./types";
import { ResearchEmptyState } from "./ResearchEmptyState";

interface EconomicPerformanceProps {
  metrics: PerformanceMetric[];
}

const labels = ["Shock", "+1Y", "+2Y", "+3Y", "+4Y"];

function pointsFor(values: number[]) {
  const all = [...values, 100];
  const min = Math.min(...all) - 1;
  const max = Math.max(...all) + 1;
  const range = max - min || 1;
  return values.map((value, index) => ({
    x: 48 + index * 126,
    y: 190 - ((value - min) / range) * 140,
    value,
  }));
}

function linePath(values: number[]) {
  return pointsFor(values).map((point, index) => `${index === 0 ? "M" : "L"}${point.x},${point.y}`).join(" ");
}

export function EconomicPerformance({ metrics }: EconomicPerformanceProps) {
  const [selectedId, setSelectedId] = useState(metrics[0]?.id ?? "");
  const descriptionId = useId();
  const selected = metrics.find((metric) => metric.id === selectedId) ?? metrics[0];

  if (!selected) {
    return (
      <section className="research-section" aria-labelledby="performance-heading">
        <div className="research-section-heading">
          <div>
            <p className="research-kicker">02 / Transmission channels</p>
            <h2 id="performance-heading" className="research-title">The shock travels before it settles.</h2>
          </div>
          <p className="research-section-intro">Trade policy reaches the economy through costs, confidence, and household purchasing power.</p>
        </div>
        <div className="mt-10">
          <ResearchEmptyState
            label="Economic model forthcoming · 07 Jan 2027"
            title="Observed data and clearly labeled model paths will be added with the report."
            visual="chart"
          />
        </div>
      </section>
    );
  }

  const managedPoints = pointsFor(selected.managed);
  const escalationPoints = pointsFor(selected.escalation);
  const finalManaged = selected.managed.at(-1) ?? 100;
  const finalEscalation = selected.escalation.at(-1) ?? 100;

  return (
    <section className="research-section" aria-labelledby="performance-heading">
      <div className="research-section-heading">
        <div>
          <p className="research-kicker">02 / Transmission channels</p>
          <h2 id="performance-heading" className="research-title">The shock travels before it settles.</h2>
        </div>
        <p className="research-section-intro">
          Trade policy reaches the economy through costs, confidence, and household purchasing power—not through the tariff line alone.
        </p>
      </div>

      <div className="mt-10 border border-border bg-card">
        <div className="flex flex-col justify-between gap-5 border-b border-border p-5 sm:flex-row sm:items-center sm:p-6">
          <div className="flex flex-wrap gap-2" role="tablist" aria-label="Economic transmission channel">
            {metrics.map((metric) => (
              <button
                key={metric.id}
                type="button"
                role="tab"
                aria-selected={selected.id === metric.id}
                onClick={() => setSelectedId(metric.id)}
                className={`chart-tab ${selected.id === metric.id ? "chart-tab-active" : ""}`}
              >
                {metric.label}
              </button>
            ))}
          </div>
          <div className="flex items-center gap-2 font-mono text-[0.5625rem] uppercase tracking-[0.12em] text-muted-foreground">
            <Info className="size-3.5" aria-hidden="true" /> Illustrative model · shock = 100
          </div>
        </div>

        <div className="grid lg:grid-cols-[1fr_260px]">
          <div className="p-4 sm:p-7">
            <svg viewBox="0 0 600 250" className="h-auto w-full" role="img" aria-labelledby={descriptionId}>
              <title id={descriptionId}>{selected.label}: illustrative managed friction and escalation paths over four years</title>
              {[50, 100, 150, 200].map((y) => <path key={y} d={`M48 ${y}H552`} className="chart-grid-line" />)}
              <path d={linePath(selected.managed)} className="chart-line chart-line-managed" />
              <path d={linePath(selected.escalation)} className="chart-line chart-line-escalation" />
              {managedPoints.map((point, index) => <circle key={`m-${index}`} cx={point.x} cy={point.y} r="4" className="chart-point-managed" />)}
              {escalationPoints.map((point, index) => <circle key={`e-${index}`} cx={point.x} cy={point.y} r="4" className="chart-point-escalation" />)}
              {labels.map((label, index) => <text key={label} x={48 + index * 126} y="229" textAnchor={index === 0 ? "start" : index === labels.length - 1 ? "end" : "middle"} className="chart-axis-label">{label}</text>)}
            </svg>
            <div className="mt-2 flex flex-wrap gap-5 font-mono text-[0.625rem] uppercase tracking-[0.12em] text-muted-foreground">
              <span className="flex items-center gap-2"><span className="h-0.5 w-5 bg-signal" /> Managed friction</span>
              <span className="flex items-center gap-2"><span className="h-0.5 w-5 bg-foreground" /> Escalation</span>
            </div>
          </div>
          <aside className="border-t border-border bg-secondary p-6 lg:border-l lg:border-t-0">
            <p className="font-mono text-[0.625rem] uppercase tracking-[0.16em] text-muted-foreground">Selected channel</p>
            <h3 className="mt-3 font-serif text-3xl">{selected.label}</h3>
            <p className="mt-4 text-sm leading-6 text-muted-foreground">{selected.description}</p>
            <dl className="mt-7 space-y-4 border-t border-border pt-5">
              <div className="flex items-end justify-between gap-4">
                <dt className="text-xs text-muted-foreground">Managed · 4Y</dt>
                <dd className="font-mono text-lg text-signal">{finalManaged.toFixed(1)}</dd>
              </div>
              <div className="flex items-end justify-between gap-4">
                <dt className="text-xs text-muted-foreground">Escalation · 4Y</dt>
                <dd className="font-mono text-lg">{finalEscalation.toFixed(1)}</dd>
              </div>
            </dl>
          </aside>
        </div>
      </div>
      <p className="research-footnote">Model paths are illustrative and do not represent observed national accounts or a forecast.</p>
    </section>
  );
}
