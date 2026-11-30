import { useState, type ReactNode } from "react";
import { ArrowDown, Check, Copy, MoveUpRight } from "lucide-react";
import { ArticleMetadata } from "./ArticleMetadata";

interface ArticleHeaderProps {
  title: ReactNode;
  dek: string;
  author: string;
  published: string;
  readTime: string;
  dateLabel?: string;
}

function TradeRouteGraphic() {
  return (
    <div className="hero-graphic" aria-hidden="true">
      <svg viewBox="0 0 700 540" fill="none" className="size-full">
        <g className="hero-grid-lines">
          {Array.from({ length: 9 }, (_, index) => (
            <path key={`v-${index}`} d={`M${50 + index * 75} 20V520`} />
          ))}
          {Array.from({ length: 7 }, (_, index) => (
            <path key={`h-${index}`} d={`M20 ${45 + index * 75}H680`} />
          ))}
        </g>
        <g className="hero-landmass">
          <path d="M89 152L126 104L192 89L221 112L256 119L244 158L206 169L185 210L145 204L132 177L103 183L89 152Z" />
          <path d="M207 236L244 249L266 301L250 354L225 404L208 365L215 320L188 275L207 236Z" />
          <path d="M363 127L405 99L467 107L504 86L578 121L605 164L564 189L524 174L489 203L445 193L417 158L378 164L363 127Z" />
          <path d="M392 205L442 196L478 232L466 294L429 349L399 318L384 263L365 239L392 205Z" />
          <path d="M548 345L585 327L624 351L612 386L564 390L537 369L548 345Z" />
        </g>
        <g className="hero-routes">
          <path d="M172 155C280 42 423 48 531 142" />
          <path d="M186 169C306 111 424 121 526 150" />
          <path d="M201 174C327 214 403 250 522 159" />
          <path d="M232 304C355 312 435 282 493 214" />
        </g>
        <g className="hero-nodes">
          <circle cx="172" cy="155" r="6" />
          <circle cx="531" cy="142" r="6" />
          <circle cx="232" cy="304" r="6" />
          <circle cx="526" cy="150" r="6" />
        </g>
        <g className="hero-coordinate">
          <text x="72" y="475">38.9072° N</text>
          <text x="72" y="495">77.0369° W</text>
          <text x="511" y="475">TRADE / 2026</text>
        </g>
      </svg>
    </div>
  );
}

export function ArticleHeader({ title, dek, author, published, readTime, dateLabel }: ArticleHeaderProps) {
  const [copyState, setCopyState] = useState<"idle" | "copied" | "error">("idle");

  async function copyArticleLink() {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopyState("copied");
      window.setTimeout(() => setCopyState("idle"), 2000);
    } catch {
      setCopyState("error");
    }
  }

  return (
    <header className="research-hero overflow-hidden bg-hero text-hero-foreground">
      <nav className="research-nav mx-auto flex max-w-[1440px] items-center justify-between border-b border-hero-line px-5 py-4 sm:px-8 lg:px-12" aria-label="Publication">
        <a href="#article-top" className="group flex items-center gap-3" aria-label="Northstar Research home">
          <span className="mo-logo">N</span>
          <span className="font-display text-lg uppercase tracking-[0.03em]">
            Northstar <span className="text-hero-muted">Research.</span>
          </span>
        </a>
        <div className="flex items-center gap-5">
          <span className="hidden font-display text-base uppercase tracking-[0.03em] text-hero-muted sm:inline">
            Global macro · No. 042
          </span>
          <button type="button" onClick={copyArticleLink} className="hero-share-button" aria-live="polite">
            {copyState === "copied" ? <Check className="size-3.5" /> : <Copy className="size-3.5" />}
            {copyState === "copied" ? "Copied" : copyState === "error" ? "Copy unavailable" : "Share"}
          </button>
        </div>
      </nav>

      <div id="article-top" className="relative mx-auto max-w-[1440px] px-5 pb-10 pt-14 sm:px-8 sm:pt-20 lg:px-12 lg:pb-14 lg:pt-24">
        <TradeRouteGraphic />
        <div className="relative z-10">
          <div className="hero-tags" aria-label="Article topics">
            <span className="hero-tag">Special Report</span>
            <span className="hero-tag">Trade Policy</span>
            <span className="hero-tag">Economic Security</span>
            <span className="hero-tag">Asset Scenarios</span>
          </div>
          <h1 className="max-w-5xl font-serif text-[clamp(3.6rem,9vw,8.8rem)] font-medium leading-[0.82] tracking-[-0.055em]">
            {title}
          </h1>
          <div className="mt-10 grid items-end gap-8 lg:mt-16 lg:grid-cols-[1fr_0.8fr] lg:gap-20">
            <p className="max-w-2xl font-serif text-xl leading-relaxed text-hero-muted sm:text-2xl">{dek}</p>
            <div className="flex items-center gap-3 lg:justify-end">
              <a href="#executive-summary" className="hero-primary-link">
                Explore the outline <ArrowDown className="size-4" />
              </a>
              <a href="#sources" className="hero-icon-link" aria-label="Jump to article sources">
                <MoveUpRight className="size-4" />
              </a>
            </div>
          </div>
          <div className="mt-12 max-w-4xl lg:mt-16">
            <ArticleMetadata author={author} published={published} readTime={readTime} dateLabel={dateLabel ?? "Published"} />
          </div>
        </div>
      </div>
    </header>
  );
}
