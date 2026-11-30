import type { Highlight } from "./types";

interface KeyHighlightsProps {
  highlights: Highlight[];
}

export function KeyHighlights({ highlights }: KeyHighlightsProps) {
  return (
    <section id="executive-summary" className="scroll-mt-8 border-y border-border bg-card">
      <div className="mx-auto max-w-[1440px] px-5 py-12 sm:px-8 lg:px-12 lg:py-16">
        <div className="mb-8 flex items-end justify-between gap-4">
          <div>
            <p className="research-kicker">Executive summary</p>
            <h2 className="mt-2 font-serif text-3xl tracking-tight sm:text-4xl">What the report will examine</h2>
          </div>
          <span className="hidden font-mono text-[0.625rem] uppercase tracking-[0.18em] text-muted-foreground md:block">
            Facts / Framework
          </span>
        </div>
        <div className="grid border-l border-t border-border sm:grid-cols-2 xl:grid-cols-4">
          {highlights.map((highlight, index) => (
            <article key={highlight.label} className="group relative border-b border-r border-border p-6 transition-colors hover:bg-secondary lg:p-8">
              <span className="absolute right-5 top-5 font-mono text-[0.625rem] text-muted-foreground">
                0{index + 1}
              </span>
              <p className="font-serif text-5xl tracking-[-0.04em] text-signal lg:text-6xl">{highlight.value}</p>
              <h3 className="mt-8 font-mono text-[0.6875rem] font-semibold uppercase tracking-[0.14em]">{highlight.label}</h3>
              <p className="mt-3 text-sm leading-6 text-muted-foreground">{highlight.description}</p>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}
