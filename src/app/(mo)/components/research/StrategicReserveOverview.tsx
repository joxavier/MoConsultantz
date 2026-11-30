import { BatteryCharging, Factory, Gem, Landmark } from "lucide-react";
import type { Reserve } from "./types";

interface StrategicReserveOverviewProps {
  reserves: Reserve[];
}

const icons = [BatteryCharging, Gem, Factory, Landmark];

export function StrategicReserveOverview({ reserves }: StrategicReserveOverviewProps) {
  return (
    <section className="research-section" aria-labelledby="reserves-heading">
      <div className="research-section-heading">
        <div>
          <p className="research-kicker">06 / Strategic reserves</p>
          <h2 id="reserves-heading" className="research-title">Resilience is more than inventory.</h2>
        </div>
        <p className="research-section-intro">
          The report will assess resilience as a system of physical, productive, and financial buffers.
        </p>
      </div>
      <div className="mt-10 grid border-l border-t border-border sm:grid-cols-2">
        {reserves.map((reserve, index) => {
          const Icon = icons[index % icons.length] ?? Landmark;
          return (
            <article key={reserve.title} className="reserve-card">
              <div className="flex items-start justify-between gap-4">
                <span className="grid size-11 place-items-center border border-border bg-card text-signal">
                  <Icon className="size-5" strokeWidth={1.5} aria-hidden="true" />
                </span>
                <span className="font-mono text-[0.625rem] text-muted-foreground">{reserve.number}</span>
              </div>
              <p className="mt-8 font-mono text-[0.5625rem] uppercase tracking-[0.18em] text-signal">{reserve.category}</p>
              <h3 className="mt-2 font-serif text-3xl tracking-tight">{reserve.title}</h3>
              <p className="mt-4 max-w-md text-sm leading-6 text-muted-foreground">{reserve.description}</p>
              <div className="mt-7 flex items-center justify-between border-t border-border pt-4 font-mono text-[0.5625rem] uppercase tracking-[0.14em] text-muted-foreground">
                <span>Research dimension</span><span className="text-foreground">{reserve.priority}</span>
              </div>
            </article>
          );
        })}
      </div>
    </section>
  );
}
