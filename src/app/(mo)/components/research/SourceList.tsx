import { ArrowUpRight, BookOpen } from "lucide-react";
import type { ResearchSource } from "./types";

interface SourceListProps {
  sources: ResearchSource[];
}

export function SourceList({ sources }: SourceListProps) {
  return (
    <section id="sources" className="research-section scroll-mt-8" aria-labelledby="sources-heading">
      <div className="research-section-heading">
        <div>
          <p className="research-kicker">07 / Research sources</p>
          <h2 id="sources-heading" className="research-title">A transparent reading framework.</h2>
        </div>
        <p className="research-section-intro">
          Primary institutions and research collections that will inform the report. Specific citations will accompany the published analysis.
        </p>
      </div>
      <ol className="mt-10 border-t border-border">
        {sources.map((source, index) => (
          <li key={source.url} className="source-row">
            <span className="font-mono text-[0.625rem] text-muted-foreground">{String(index + 1).padStart(2, "0")}</span>
            <BookOpen className="hidden size-4 text-signal sm:block" aria-hidden="true" />
            <a href={source.url} target="_blank" rel="noreferrer" className="group min-w-0 flex-1">
              <span className="block font-mono text-[0.5625rem] uppercase tracking-[0.14em] text-muted-foreground">{source.publisher} · {source.date}</span>
              <span className="mt-2 block font-serif text-xl leading-snug underline decoration-transparent underline-offset-4 transition-colors group-hover:text-signal group-hover:decoration-signal sm:text-2xl">{source.title}</span>
            </a>
            <ArrowUpRight className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
          </li>
        ))}
      </ol>
    </section>
  );
}
