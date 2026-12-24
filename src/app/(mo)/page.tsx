import type { Metadata } from "next";
import Link from "next/link";
import articlesData from "./feed/articles.json";
import { BOOKING_URL, CONSULTING_SERVICES } from "@/lib/consulting";
import { MO_APPS } from "@/lib/moosApps";
import { pinnedPosts } from "@/lib/substack";
import { MoCoinStats, MoIdCard } from "./_home/HomeClient";

// modevz.ca: MoDevz consulting and the Mo ecosystem (formerly MoOS) on one
// page. Light, editorial layout: a full-bleed hero, a featured story, what we
// do, the Mo apps with Mo ID sign-in, live MoCoin figures, then a booking CTA.
// The site footer carries the newsletter signup. Served at "/" by src/middleware.ts.

export const metadata: Metadata = {
  title: { absolute: "MoDevz | Technical Consulting & the Mo Ecosystem" },
  description:
    "MoDevz solves the technology bottlenecks slowing growing businesses down, and builds the Mo ecosystem: MoCoin, the Strategic Reserve, Ank and Mo ID.",
  alternates: { canonical: "/" },
};

const FONTS = "https://fonts.googleapis.com/css2?family=Outfit:wght@400;500;600;700&display=swap";

type Article = { id: string; title: string; excerpt?: string; date: string; imageUrl?: string; externalLink?: string; author: string; tags: string[]; comingSoon?: boolean };

const shortDate = (date: string) => new Date(date).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" });

type Story = { key: string; label: string; title: string; excerpt?: string; href: string; external: boolean; image?: string; byline: string };

function featuredStories(): Story[] {
  const pinned = pinnedPosts().map((post) => ({
    key: post.id,
    label: post.tags[0] || "Vibes",
    title: post.title,
    excerpt: post.excerpt,
    href: post.externalLink,
    external: true,
    byline: post.author,
  }));
  const local = (articlesData as Article[])
    .slice()
    .sort((a, b) => Date.parse(b.date) - Date.parse(a.date))
    .slice(0, 3)
    .map((article) => ({
      key: `feed-${article.id}`,
      label: article.comingSoon ? `Coming ${shortDate(article.date)}` : article.tags[0] || "Vibes",
      title: article.title,
      excerpt: article.excerpt,
      href: article.externalLink || `/feed/${article.id}`,
      external: Boolean(article.externalLink),
      image: article.imageUrl,
      byline: article.author,
    }));
  return [...pinned, ...local].slice(0, 4);
}

function StoryLink({ story, className, children }: { story: Story; className?: string; children: React.ReactNode }) {
  return story.external ? (
    <a href={story.href} target="_blank" rel="noopener noreferrer" className={className}>
      {children}
    </a>
  ) : (
    <Link href={story.href} className={className}>
      {children}
    </Link>
  );
}

const Label = ({ children, light = false }: { children: React.ReactNode; light?: boolean }) => (
  <p className={`text-xs font-semibold uppercase tracking-[0.18em] ${light ? "text-white/70" : "text-[var(--h-muted)]"}`}>{children}</p>
);

export default function HomePage() {
  const [lead, ...stories] = featuredStories();
  const ecosystem = MO_APPS.filter((app) => app.category === "ecosystem");
  const launchpad = MO_APPS.filter((app) => app.category === "launchpad");

  return (
    <main
      className="home min-h-screen bg-white text-[var(--h-ink)]"
      style={{ fontFamily: "Inter, ui-sans-serif, system-ui, sans-serif" }}
    >
      <link rel="stylesheet" href={FONTS} />
      <style
        dangerouslySetInnerHTML={{
          __html: `.home{--h-ink:#1e1e1e;--h-muted:#5c5e73;--h-line:#d8dde8;--h-soft:#f4f6fa;--h-accent:#2563eb}.home .font-display{font-family:Outfit,Inter,ui-sans-serif,sans-serif;letter-spacing:-0.02em}`,
        }}
      />

      {/* Hero */}
      <section className="relative isolate flex min-h-[92vh] items-end overflow-hidden bg-[#0b0d12] px-4 pb-16 pt-36 text-white sm:px-6 sm:pb-24">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/hero.jpg" alt="" className="absolute inset-0 -z-20 h-full w-full object-cover opacity-60" />
        <div className="absolute inset-0 -z-10 bg-gradient-to-t from-[#0b0d12] via-[#0b0d12]/60 to-[#0b0d12]/20" />
        <div className="mx-auto w-full max-w-6xl">
          <Label light>MoDevz · Waterloo &amp; Toronto</Label>
          <h1 className="font-display mt-5 max-w-4xl text-5xl font-semibold leading-[1.02] sm:text-7xl">
            Solve the technology bottlenecks slowing your business down.
          </h1>
          <p className="mt-6 max-w-2xl text-lg leading-relaxed text-white/80">
            Strategy, software and security for growing businesses, and the Mo ecosystem we build alongside them: MoCoin, the Strategic Reserve and Ank.
          </p>
          <div className="mt-9 flex flex-col gap-3 sm:flex-row">
            <Link href="/technical-consulting" className="rounded-full bg-white px-7 py-4 text-center font-semibold text-[var(--h-ink)] transition-opacity hover:opacity-85">
              Work with us
            </Link>
            <a href="#mo" className="rounded-full border border-white/40 px-7 py-4 text-center font-semibold text-white hover:bg-white/10">
              Explore the Mo ecosystem
            </a>
          </div>
        </div>
      </section>

      {/* Featured story */}
      {lead && (
        <section className="mx-auto max-w-6xl px-4 py-20 sm:px-6 sm:py-28">
          <div className="flex items-end justify-between gap-4">
            <Label>From Vibes</Label>
            <Link href="/feed" className="text-sm font-semibold text-[var(--h-accent)]">
              All articles →
            </Link>
          </div>
          <StoryLink story={lead} className="group mt-6 grid gap-8 rounded-3xl bg-[var(--h-soft)] p-6 transition-colors hover:bg-[#eef1f7] sm:p-10 md:grid-cols-[1.4fr_1fr] md:items-center">
            <div>
              <Label>{lead.label}</Label>
              <h2 className="font-display mt-3 text-3xl font-semibold leading-tight sm:text-5xl">{lead.title}</h2>
              {lead.excerpt && <p className="mt-4 line-clamp-4 leading-relaxed text-[var(--h-muted)]">{lead.excerpt}</p>}
              <p className="mt-6 text-sm font-semibold">{lead.byline} · Read →</p>
            </div>
            <div className="hidden aspect-[4/3] rounded-2xl bg-gradient-to-br from-[#3ca5de] to-[#8743f7] md:block" aria-hidden="true" />
          </StoryLink>
          <div className="mt-6 grid gap-6 md:grid-cols-3">
            {stories.map((story) => (
              <StoryLink key={story.key} story={story} className="group block">
                <div className="aspect-[16/10] overflow-hidden rounded-2xl bg-[var(--h-soft)]">
                  {story.image && (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={story.image} alt="" loading="lazy" className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105" />
                  )}
                </div>
                <div className="mt-4">
                  <Label>{story.label}</Label>
                  <h3 className="font-display mt-2 text-xl font-semibold leading-snug group-hover:text-[var(--h-accent)]">{story.title}</h3>
                </div>
              </StoryLink>
            ))}
          </div>
        </section>
      )}

      {/* What we do */}
      <section className="border-y border-[var(--h-line)] bg-[var(--h-soft)]">
        <div className="mx-auto max-w-6xl px-4 py-20 sm:px-6 sm:py-28">
          <div className="grid gap-6 md:grid-cols-[1fr_1.2fr] md:items-end">
            <h2 className="font-display text-4xl font-semibold leading-tight sm:text-5xl">Start with the business outcome, then build only what matters.</h2>
            <p className="text-lg leading-relaxed text-[var(--h-muted)]">
              Founder-led companies and growing teams bring us their most expensive bottleneck. We find the practical path forward and help build it.
            </p>
          </div>
          <div className="mt-12 grid gap-4 md:grid-cols-3">
            {CONSULTING_SERVICES.map(([title, description], index) => (
              <div key={title} className="rounded-3xl border border-[var(--h-line)] bg-white p-7">
                <p className="font-display text-sm font-semibold text-[var(--h-accent)]">0{index + 1}</p>
                <h3 className="font-display mt-6 text-2xl font-semibold">{title}</h3>
                <p className="mt-3 leading-relaxed text-[var(--h-muted)]">{description}</p>
              </div>
            ))}
          </div>
          <div className="mt-10 flex flex-col gap-3 sm:flex-row">
            <Link href="/technical-consulting" className="rounded-full bg-[var(--h-ink)] px-7 py-4 text-center font-semibold text-white hover:opacity-85">
              Work with us
            </Link>
            <Link href="/plans" className="rounded-full border border-[var(--h-ink)] px-7 py-4 text-center font-semibold hover:bg-white">
              See plans
            </Link>
          </div>
        </div>
      </section>

      {/* The Mo ecosystem (formerly MoOS) */}
      <section id="mo" className="mx-auto max-w-6xl scroll-mt-28 px-4 py-20 sm:px-6 sm:py-28">
        <Label>The Mo ecosystem</Label>
        <div className="mt-4 grid gap-10 lg:grid-cols-[1.3fr_1fr]">
          <div>
            <h2 className="font-display text-4xl font-semibold leading-tight sm:text-5xl">Everything we build, in one place.</h2>
            <ul className="mt-10 divide-y divide-[var(--h-line)] border-y border-[var(--h-line)]">
              {ecosystem.map((app) => (
                <li key={app.name}>
                  <a href={app.link} className="group flex items-center justify-between gap-6 py-5">
                    <span>
                      <span className="font-display block text-xl font-semibold group-hover:text-[var(--h-accent)]">{app.name}</span>
                      <span className="mt-1 block text-sm leading-relaxed text-[var(--h-muted)]">{app.description}</span>
                    </span>
                    <span aria-hidden="true" className="shrink-0 text-xl text-[var(--h-muted)] transition-transform group-hover:translate-x-1 group-hover:text-[var(--h-accent)]">
                      →
                    </span>
                  </a>
                </li>
              ))}
            </ul>
            {launchpad.length > 0 && (
              <div className="mt-8">
                <Label>On the launchpad</Label>
                <div className="mt-3 flex flex-wrap gap-2">
                  {launchpad.map((app) => (
                    <a key={app.name} href={app.link} className="rounded-full border border-[var(--h-line)] px-4 py-2 text-sm font-semibold hover:border-[var(--h-ink)]">
                      {app.name}
                    </a>
                  ))}
                </div>
              </div>
            )}
          </div>
          <div className="lg:pt-2">
            <MoIdCard />
          </div>
        </div>
      </section>

      {/* MoCoin, live */}
      <section className="bg-[#0b0d12] text-white">
        <div className="mx-auto max-w-6xl px-4 py-20 sm:px-6 sm:py-24">
          <Label light>MoCoin, live</Label>
          <h2 className="font-display mt-4 max-w-3xl text-4xl font-semibold leading-tight sm:text-5xl">A token backed by a transparent Strategic Reserve.</h2>
          <div className="mt-12">
            <MoCoinStats />
          </div>
        </div>
      </section>

      {/* Booking CTA */}
      <section className="mx-auto max-w-6xl px-4 py-20 sm:px-6 sm:py-28">
        <div className="rounded-3xl border border-[var(--h-line)] p-8 sm:p-14">
          <h2 className="font-display max-w-3xl text-4xl font-semibold leading-tight sm:text-5xl">What is the most expensive bottleneck in your business?</h2>
          <p className="mt-5 max-w-2xl text-lg leading-relaxed text-[var(--h-muted)]">
            Bring the problem. We&apos;ll tell you whether there&apos;s a practical path forward and whether we&apos;re the right fit.
          </p>
          <a href={BOOKING_URL} target="_blank" rel="noopener noreferrer" className="mt-8 inline-block rounded-full bg-[var(--h-ink)] px-7 py-4 font-semibold text-white hover:opacity-85">
            Book a free strategy call
          </a>
        </div>
      </section>

    </main>
  );
}
