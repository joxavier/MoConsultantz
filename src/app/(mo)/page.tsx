import Slogan from "./_home/Slogan";
import { projectId } from "@/lib/goToProject";
import { hasHandoff } from "@/lib/moStars";
import type { Metadata } from "next";
import Link from "next/link";
import articlesData from "./feed/articles.json";
import { BOOKING_URL, CONSULTING_SERVICES } from "@/lib/consulting";
import { MO_BRANCHES, MO_MISSION, MO_PILLARS, MO_VISION } from "@/lib/moAbout";
import { BRANCH_SERVICE_AREAS } from "@/lib/services";
import { MO_APPS } from "@/lib/moosApps";
import { pinnedPosts } from "@/lib/substack";
import { MoCoinStats, MoIdCard } from "./_home/HomeClient";
import LogoJourney from "./_home/LogoJourney";
import { LogoGhost } from "./components/moConstellation";
import { StarMap, StarMapStatus } from "./_home/StarMap";

// modevz.ca: MoDevz consulting and the Mo ecosystem (formerly MoOS) on one
// page. Light, editorial layout: the Mo logo hero, a featured story, what we
// do, About Mo with the ecosystem (formerly the About and MoOS pages) and Mo
// ID sign-in, live MoCoin figures, then a booking CTA.
// The site footer carries the newsletter signup. Served at "/" by src/middleware.ts.

export const metadata: Metadata = {
  title: { absolute: "Mo | Where Small Business Happens" },
  description:
    "Mo is a team and ecosystem for growing businesses: consulting, software and security from MoDevz, plus MoCoin, the Strategic Reserve, Ank and Mo ID.",
  alternates: { canonical: "/" },
};

const FONTS = "https://fonts.googleapis.com/css2?family=Outfit:wght@400;500;600;700&display=swap";

type Article = { id: string; title: string; excerpt?: string; date: string; imageUrl?: string; externalLink?: string; author: string; tags: string[]; comingSoon?: boolean };

const shortDate = (date: string) => new Date(date).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" });

type Story = { key: string; label: string; title: string; excerpt?: string; href: string; external: boolean; image?: string; byline: string };

// The stories highlighted on the home page, in order: the first is the large
// lead. Keys are "feed-<article id>" for Vibes articles and the post's id
// (substack-<publication>:<slug>) for Substack posts. If one is missing, the
// newest articles fill in.
const HIGHLIGHTS = ["feed-12", "substack-buildfromhere:day-1-the-waterloo-thesis", "substack-amiralventures:the-founder-wears-prada"];

function featuredStories(): Story[] {
  const pinned: Story[] = pinnedPosts().map((post) => ({
    key: post.id,
    label: post.tags[0] || "Vibes",
    title: post.title,
    excerpt: post.excerpt,
    href: post.externalLink,
    external: true,
    image: post.imageUrl,
    byline: post.author,
  }));
  const local: Story[] = (articlesData as Article[])
    .slice()
    .sort((a, b) => Date.parse(b.date) - Date.parse(a.date))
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
  const all = [...pinned, ...local];
  const chosen = HIGHLIGHTS.flatMap((key) => all.filter((story) => story.key === key));
  const fill = all.filter((story) => !chosen.includes(story));
  return [...chosen, ...fill].slice(0, 3);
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
          __html: `.home{--h-ink:#1e1e1e;--h-muted:#5c5e73;--h-line:#d8dde8;--h-soft:#f4f6fa;--h-accent:#7a2bed}.home .font-display{font-family:Outfit,Inter,ui-sans-serif,sans-serif;letter-spacing:-0.02em}`,
        }}
      />

      {/* The one Mo logo, travelling between the hero, the top left corner and the phone bottom bar. */}
      <LogoJourney />
      <link rel="preconnect" href="https://metaparlour.io" />

      {/* Hero: the Mo logo on Mo's blue and purple, under the visitor's own night sky, live. */}
      <section className="relative isolate overflow-hidden bg-[#06060c] px-4 pb-16 pt-32 text-white sm:px-6 sm:pb-24 sm:pt-40">
        <div aria-hidden="true" className="absolute inset-0 -z-10 bg-[radial-gradient(ellipse_at_top_left,rgba(60,165,222,0.35),transparent_55%),radial-gradient(ellipse_at_bottom_right,rgba(135,67,247,0.4),transparent_55%)]" />
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10">
          <StarMap />
        </div>
        <div className="mx-auto grid w-full max-w-6xl items-center gap-10 lg:grid-cols-[1.25fr_1fr]">
          <div className="order-2 lg:order-1">
            <Label light>Mo · Where small business happens</Label>
            <h1 className="font-display mt-5 max-w-4xl text-5xl font-semibold leading-[1.02] sm:text-7xl">
              Solve the technology bottlenecks slowing your business down.
            </h1>
            <p className="mt-6 max-w-2xl text-lg leading-relaxed text-white/80">
              Mo is a team and an ecosystem for growing businesses: strategy, software and security from MoDevz, alongside MoCoin, the Strategic Reserve and Ank.
            </p>
            <div className="mt-9 flex flex-col gap-3 sm:flex-row">
              <Link href="/plans" className="rounded-full bg-mo-gradient px-7 py-4 text-center font-semibold text-white shadow-lg shadow-purple-900/40 transition-opacity hover:opacity-90">
                Work with us
              </Link>
              <a href="#mo" className="rounded-full border border-white/40 px-7 py-4 text-center font-semibold text-white hover:bg-white/10">
                Explore the Mo ecosystem
              </a>
            </div>
            <StarMapStatus />
          </div>
          <div className="order-1 flex justify-center lg:order-2">
            <div className="relative flex aspect-square w-48 items-center justify-center rounded-[2.5rem] bg-mo-gradient p-[3px] shadow-2xl shadow-purple-900/50 sm:w-64 lg:w-80">
              <div className="relative flex h-full w-full items-center justify-center rounded-[calc(2.5rem-3px)] bg-[#0b0b14]">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src="/mo-dark.png" alt="Mo" data-mo-dock="hero" width={837} height={768} className="h-auto w-3/5 drop-shadow-[0_0_30px_rgba(135,67,247,0.45)]" />
                <LogoGhost className="absolute w-3/5 text-white opacity-30" />
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Featured story */}
      {lead && (
        <section id="vibes" className="mx-auto max-w-6xl px-4 py-20 sm:px-6 sm:py-28">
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
            {lead.image ? (
              <div className="aspect-[2/1] overflow-hidden rounded-2xl bg-[#0b0b14]">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={lead.image} alt="" className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105" />
              </div>
            ) : (
              <div className="hidden aspect-[4/3] rounded-2xl bg-gradient-to-br from-[#3ca5de] to-[#8743f7] md:block" aria-hidden="true" />
            )}
          </StoryLink>
          <div className="mt-6 grid gap-6 md:grid-cols-2">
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
      <section id="approach" className="border-y border-[var(--h-line)] bg-[var(--h-soft)]">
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
                <p className="font-display bg-mo-gradient bg-clip-text text-sm font-semibold text-transparent">0{index + 1}</p>
                <h3 className="font-display mt-6 text-2xl font-semibold">{title}</h3>
                <p className="mt-3 leading-relaxed text-[var(--h-muted)]">{description}</p>
              </div>
            ))}
          </div>
          <div className="mt-10 flex flex-col gap-3 sm:flex-row">
            <Link href="/plans" className="rounded-full bg-mo-gradient px-7 py-4 text-center font-semibold text-white hover:opacity-90">
              Services &amp; plans
            </Link>
            <Link href="/book" className="rounded-full border border-[var(--h-ink)] px-7 py-4 text-center font-semibold hover:bg-white">
              Book a free call
            </Link>
          </div>
        </div>
      </section>

      {/* About Mo and the ecosystem (formerly the About and MoOS pages) */}
      <section id="about" className="scroll-mt-28 border-b border-[var(--h-line)]">
        <div className="mx-auto max-w-6xl px-4 pt-20 sm:px-6 sm:pt-28">
          <Label>About Mo</Label>
          <div className="mt-4 grid gap-8 lg:grid-cols-[1.3fr_1fr] lg:items-end">
            <h2 className="font-display text-4xl font-semibold leading-tight sm:text-5xl">
              Built to help entrepreneurs compete at a global level.
            </h2>
            <p className="text-lg leading-relaxed text-[var(--h-muted)]">
              The Mo Ecosystem gives growing businesses the tools, technology and financial infrastructure to scale sustainably. Our digital asset,{" "}
              <a href="/vestmentz/mocoin" className="font-semibold text-[var(--h-accent)] underline-offset-4 hover:underline">
                MoCoin
              </a>
              , fuels the mission, unlocking access, rewards and long-term value for members across the ecosystem.
            </p>
          </div>

          <div className="mt-10 grid gap-4 md:grid-cols-2">
            {[
              ["Our mission", MO_MISSION],
              ["Our vision", MO_VISION],
            ].map(([title, text]) => (
              <div key={title} className="rounded-3xl bg-mo-gradient p-[1.5px]">
                <div className="h-full rounded-[calc(1.5rem-1.5px)] bg-white p-7">
                  <p className="font-display bg-mo-gradient bg-clip-text text-sm font-semibold uppercase tracking-[0.14em] text-transparent">{title}</p>
                  <p className="font-display mt-3 text-xl font-medium leading-snug">{text}</p>
                </div>
              </div>
            ))}
          </div>

          <div id="services" className="mt-16 flex scroll-mt-28 flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
            <h3 className="font-display text-2xl font-semibold">Three branches, one ecosystem</h3>
            <Link href="/plans" className="text-sm font-semibold text-[var(--h-accent)]">
              Services &amp; plans →
            </Link>
          </div>
          <div className="mt-5 grid gap-4 md:grid-cols-3">
            {MO_BRANCHES.map((branch) => (
              <div key={branch.title} id={projectId(branch.title)} data-branch={branch.title} className="flex scroll-mt-28 flex-col rounded-3xl border border-[var(--h-line)] bg-[var(--h-soft)] p-7">
                <Link href={branch.link} className="font-display text-xl font-semibold hover:text-[var(--h-accent)]">
                  {branch.title}
                </Link>
                <p className="mt-3 leading-relaxed text-[var(--h-muted)]">{branch.description}</p>
                {BRANCH_SERVICE_AREAS[branch.title]?.length > 0 && (
                  <>
                    <p className="mt-6 text-xs font-semibold uppercase tracking-[0.14em] text-[var(--h-muted)]">Service areas</p>
                    <ul className="mt-2 flex-1 divide-y divide-[var(--h-line)] border-t border-[var(--h-line)]">
                      {BRANCH_SERVICE_AREAS[branch.title].map(({ area, features }) => (
                        <li key={area} className="py-3">
                          <p className="font-semibold">{area}</p>
                          <p className="mt-0.5 text-sm leading-relaxed text-[var(--h-muted)]">{features.join(" · ")}</p>
                        </li>
                      ))}
                    </ul>
                  </>
                )}
                <Link href={branch.link} className="mt-5 text-sm font-semibold text-[var(--h-accent)]">
                  Explore {branch.title} →
                </Link>
              </div>
            ))}
          </div>
        </div>

        {/* The apps (formerly MoOS) and Mo ID */}
        <div id="mo" className="mx-auto max-w-6xl scroll-mt-28 px-4 py-16 sm:px-6 sm:py-20">
          <div className="grid gap-10 lg:grid-cols-[1.3fr_1fr]">
            <div>
              <h3 className="font-display text-2xl font-semibold">Everything we build, in one place</h3>
              <ul className="mt-6 divide-y divide-[var(--h-line)] border-y border-[var(--h-line)]">
                {ecosystem.map((app) => (
                  <li key={app.name} id={projectId(app.name)} className="scroll-mt-28">
                    <a href={app.link} data-star-handoff={hasHandoff(app.name) ? "" : undefined} className="group flex items-center justify-between gap-6 py-5">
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
                      <a key={app.name} id={projectId(app.name)} href={app.link} className="scroll-mt-28 rounded-full border border-[var(--h-line)] px-4 py-2 text-sm font-semibold hover:border-purple-400">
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

          <h3 className="font-display mt-16 text-2xl font-semibold">Our pillars</h3>
          <div className="mt-5 grid gap-4 md:grid-cols-3">
            {MO_PILLARS.map((pillar, index) => (
              <div key={pillar.title} className="rounded-3xl border border-[var(--h-line)] p-7">
                <p className="font-display bg-mo-gradient bg-clip-text text-sm font-semibold text-transparent">0{index + 1}</p>
                <p className="font-display mt-4 text-xl font-semibold">{pillar.title}</p>
                <p className="mt-2 leading-relaxed text-[var(--h-muted)]">{pillar.description}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* MoCoin, live */}
      <section id="mocoin" className="relative isolate overflow-hidden bg-[#06060c] text-white">
        <div aria-hidden="true" className="absolute inset-0 -z-10 bg-[radial-gradient(ellipse_at_top_right,rgba(135,67,247,0.3),transparent_55%),radial-gradient(ellipse_at_bottom_left,rgba(60,165,222,0.22),transparent_50%)]" />
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10 opacity-70">
          <StarMap />
        </div>
        <div className="mx-auto max-w-6xl px-4 py-20 sm:px-6 sm:py-24">
          <Label light>MoCoin, live</Label>
          <h2 className="font-display mt-4 max-w-3xl text-4xl font-semibold leading-tight sm:text-5xl">A token backed by a transparent Strategic Reserve.</h2>
          <div className="mt-12">
            <MoCoinStats />
          </div>
        </div>
      </section>

      {/* Booking CTA */}
      <section id="contact" className="mx-auto max-w-6xl px-4 py-20 sm:px-6 sm:py-28">
        <div className="rounded-3xl border border-purple-200 bg-gradient-to-br from-blue-50 to-purple-50 p-8 sm:p-14">
          <h2 className="font-display max-w-3xl text-4xl font-semibold leading-tight sm:text-5xl">What is the most expensive bottleneck in your business?</h2>
          <p className="mt-5 max-w-2xl text-lg leading-relaxed text-[var(--h-muted)]">
            Bring the problem. We&apos;ll tell you whether there&apos;s a practical path forward and whether we&apos;re the right fit.
          </p>
          <a href={BOOKING_URL} target="_blank" rel="noopener noreferrer" className="mt-8 inline-block rounded-full bg-mo-gradient px-7 py-4 font-semibold text-white hover:opacity-90">
            Book a free strategy call
          </a>
        </div>
      </section>

      {/* The slogan, typed out. On phones it ends above the bottom bar, where the logo lands. */}
      <section className="relative isolate overflow-hidden bg-[#06060c] px-4 pb-52 pt-24 text-center text-white sm:px-6 md:py-36">
        <div aria-hidden="true" className="absolute inset-0 -z-10 bg-[radial-gradient(ellipse_at_bottom,rgba(135,67,247,0.35),transparent_60%)]" />
        <Slogan />
      </section>
    </main>
  );
}
