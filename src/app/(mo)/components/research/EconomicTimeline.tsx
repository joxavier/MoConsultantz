import { useState } from "react";
import { ArrowUpRight } from "lucide-react";
import type { TimelineEvent } from "./types";
import { ResearchEmptyState } from "./ResearchEmptyState";

interface EconomicTimelineProps {
  events: TimelineEvent[];
}

export function EconomicTimeline({ events }: EconomicTimelineProps) {
  const [selectedIndex, setSelectedIndex] = useState(0);
  const selected = events[selectedIndex] ?? events[0];

  if (!selected) {
    return (
      <section className="research-section" aria-labelledby="timeline-heading">
        <div className="research-section-heading">
          <div>
            <p className="research-kicker">01 / Policy chronology</p>
            <h2 id="timeline-heading" className="research-title">From tariff lever to economic doctrine.</h2>
          </div>
          <p className="research-section-intro">The full report will trace the decisions and policy shifts that shaped the trade conflict.</p>
        </div>
        <div className="mt-10">
          <ResearchEmptyState label="Chronology forthcoming · 07 Jan 2027" title="A sourced timeline of the events that changed the trade landscape." />
        </div>
      </section>
    );
  }

  return (
    <section className="research-section" aria-labelledby="timeline-heading">
      <div className="research-section-heading">
        <div>
          <p className="research-kicker">01 / Policy chronology</p>
          <h2 id="timeline-heading" className="research-title">From tariff lever to economic doctrine.</h2>
        </div>
        <p className="research-section-intro">
          What began as a discrete trade remedy has become a durable framework for managing technology, security, and industrial capacity.
        </p>
      </div>

      <div className="mt-10 grid overflow-hidden border border-border bg-card lg:grid-cols-[0.85fr_1.15fr]">
        <div className="flex overflow-x-auto border-b border-border lg:block lg:overflow-visible lg:border-b-0 lg:border-r" role="tablist" aria-label="Trade policy timeline">
          {events.map((event, index) => (
            <button
              key={`${event.year}-${event.title}`}
              type="button"
              role="tab"
              aria-selected={selectedIndex === index}
              aria-controls="timeline-panel"
              onClick={() => setSelectedIndex(index)}
              className={`timeline-tab ${selectedIndex === index ? "timeline-tab-active" : ""}`}
            >
              <span className="font-serif text-3xl tracking-tight">{event.year}</span>
              <span className="mt-1 block max-w-40 truncate font-mono text-[0.5625rem] uppercase tracking-[0.12em] opacity-60 lg:max-w-52">
                {event.title}
              </span>
            </button>
          ))}
        </div>
        <div id="timeline-panel" role="tabpanel" className="relative flex min-h-[330px] flex-col justify-between p-7 sm:p-10 lg:p-12">
          <span className="timeline-watermark" aria-hidden="true">{selected.year}</span>
          <div className="relative">
            <p className="font-mono text-[0.625rem] tracking-[0.18em] text-signal">{selected.date}</p>
            <h3 className="mt-5 max-w-xl font-serif text-3xl leading-tight tracking-tight sm:text-4xl">{selected.title}</h3>
            <p className="mt-5 max-w-xl text-base leading-7 text-muted-foreground">{selected.description}</p>
          </div>
          <a href="#sources" className="relative mt-8 inline-flex w-fit items-center gap-2 font-mono text-[0.625rem] uppercase tracking-[0.14em] text-foreground underline decoration-border underline-offset-4 hover:decoration-signal">
            Source {String(selected.sourceNumber).padStart(2, "0")} <ArrowUpRight className="size-3.5" />
          </a>
        </div>
      </div>
    </section>
  );
}
