// Every page and subdomain of the Mo sites, keyed by its route under
// src/app/(mo). One list drives the breadcrumb trail on every page, the
// "Mo network" links in the footer, and the sitemap, so they can't drift.
//
// `url` is where the page lives publicly (its canonical address): a subdomain
// for the ones that have one, otherwise a path on modevz.ca.
//   listed: false  keeps a page out of the network list and sitemap (private
//                  and utility pages); it still gets breadcrumbs.
//   indexed: false listed in the network, but kept out of the sitemap while
//                  the page asks search engines not to index it (drafts).
//   hidden: true   no crumb and no listing; its children skip it (the Team
//                  page, hidden for now: the middleware redirects it).
//   ecosystem: true a Mo ecosystem product: its trail is Home › Mo ecosystem
//                  › it, whatever folder its code lives in.

export const SITE_URL = "https://modevz.ca";

export type SitePage = {
  route: string;
  name: string;
  url: string;
  description?: string;
  listed?: boolean;
  indexed?: boolean;
  hidden?: boolean;
  ecosystem?: boolean;
  // Hostnames that also serve this page (shown in the domain list).
  aliases?: string[];
};

export const SITE_PAGES: SitePage[] = [
  { route: "", name: "Home", url: SITE_URL, description: "MoDevz: technical consulting for growing businesses", aliases: ["modevz.com", "moconsultantz.com"] },

  // MoDevz
  { route: "devz", name: "MoDevz", url: `${SITE_URL}/devz`, description: "Custom software, automation and cybersecurity", aliases: ["devz.modevz.ca"] },
  { route: "devz/xavieracademy", name: "Xavier Academy", url: "https://xavieracademy.modevz.ca", description: "Hands-on tech training", ecosystem: true, aliases: ["academy.modevz.ca"] },
  { route: "devz/ank", name: "Ank", url: "https://ank.modevz.ca", description: "Business account and Mo sign-in", ecosystem: true },
  { route: "devz/ank/signin", name: "Sign in", url: "https://ank.modevz.ca/signin", listed: false },
  { route: "devz/ank/signin/google", name: "Google", url: "https://ank.modevz.ca/signin/google", listed: false },
  { route: "devz/ank/account", name: "Account", url: "https://ank.modevz.ca/account", listed: false },
  { route: "devz/primaspaces", name: "Prima Spaces", url: "https://primaspaces.modevz.ca", listed: false },
  { route: "devz/dashboard", name: "Dashboard", url: `${SITE_URL}/devz/dashboard`, listed: false },

  // MoConsultantz
  { route: "consultantz", name: "MoConsultantz", url: `${SITE_URL}/consultantz`, description: "Business strategy with hands-on implementation", aliases: ["consultantz.modevz.ca"] },
  { route: "consultantz/team", name: "Team", url: `${SITE_URL}/consultantz/team`, hidden: true },
  { route: "consultantz/team/joxavier", name: "Joshua Xavier", url: "https://josh.modevz.ca", description: "Founder, technical consultant and developer", aliases: ["joxavier.modevz.ca"] },
  { route: "consultantz/team/josh", name: "Joshua Xavier", url: "https://josh.modevz.ca", listed: false },
  { route: "consultantz/team/limelight", name: "Emil Kiruba", url: "https://limelight.modevz.ca", description: "Actor", aliases: ["emil.modevz.ca"] },
  { route: "consultantz/team/kellman", name: "Kellman", url: "https://kellman.modevz.ca", listed: false },
  { route: "consultantz/compugen", name: "Compugen", url: `${SITE_URL}/consultantz/compugen`, listed: false },
  { route: "consultantz/newsletter/unsubscribe", name: "Unsubscribe", url: `${SITE_URL}/consultantz/newsletter/unsubscribe`, listed: false },

  // MoVestmentz: one page, MoCoin and its Strategic Reserve. /vestmentz and
  // /vestmentz/mocoin/strategicReserve redirect to it (src/middleware.ts).
  { route: "vestmentz", name: "MoVestmentz", url: `${SITE_URL}/vestmentz/mocoin`, listed: false },
  { route: "vestmentz/mocoin", name: "MoVestmentz", url: `${SITE_URL}/vestmentz/mocoin`, description: "MoCoin and its live Strategic Reserve", aliases: ["mocoin.modevz.ca", "vestmentz.modevz.ca", "hodl.modevz.ca", "whitepaper.modevz.ca"] },
  { route: "vestmentz/mocoin/mopass", name: "MoPass", url: `${SITE_URL}/vestmentz/mocoin/mopass`, listed: false },
  { route: "vestmentz/mocoin/clients", name: "Client portfolio", url: "https://mocoin.modevz.ca/clients", listed: false },
  { route: "vestmentz/smart-contracts", name: "Smart Contracts", url: `${SITE_URL}/vestmentz/smart-contracts`, description: "Solana and EVM smart contract development" },

  // MoOS
  { route: "moos", name: "MoOS", url: `${SITE_URL}/#mo`, listed: false },
  { route: "moos/domin8AI", name: "Domin8 AI", url: "https://domin8ai.modevz.ca", description: "AI security monitoring", ecosystem: true },
  { route: "moos/domin8AI/demo", name: "Demo", url: "https://domin8ai.modevz.ca/demo", listed: false },
  { route: "moos/domin8AI/signin", name: "Sign in", url: "https://domin8ai.modevz.ca/signin", listed: false },

  // Consulting pages on modevz.ca
  { route: "technical-consulting", name: "Technical Consulting", url: `${SITE_URL}/technical-consulting`, description: "Technical consulting services and booking" },
  { route: "plans", name: "Plans", url: `${SITE_URL}/plans`, description: "Fixed-scope consulting plans" },
  { route: "services", name: "Services", url: `${SITE_URL}/#services`, listed: false },
  { route: "start", name: "Get started", url: `${SITE_URL}/start`, listed: false },
  { route: "book", name: "Book a call", url: `${SITE_URL}/book`, description: "Book a consultation" },
  { route: "book/confirmed", name: "Confirmed", url: `${SITE_URL}/book/confirmed`, listed: false },
  { route: "feed", name: "Articles", url: `${SITE_URL}/feed`, description: "Business and technology insights" },
];

// Other storefronts this deployment serves on their own domains.
export const OTHER_SITES = [
  { name: "Art by Jyxdi", url: "https://jyxdi.modevz.ca", aliases: ["jyxdi.com", "www.jyxdi.com"] },
];

const byRoute = new Map(SITE_PAGES.map((page) => [page.route, page]));

// The Mo ecosystem section of the home page.
const ECOSYSTEM = { name: "Mo ecosystem", url: `${SITE_URL}/#mo` };

export type Crumb = { name: string; url: string };

// Segments may arrive URL-encoded or not; normalise before re-encoding.
const encodeSegment = (segment: string) => {
  try {
    return encodeURIComponent(decodeURIComponent(segment));
  } catch {
    return encodeURIComponent(segment);
  }
};

const humanize = (segment: string) =>
  decodeURIComponent(segment)
    .replace(/[-_]+/g, " ")
    .replace(/([a-z])([A-Z])/g, "$1 $2")
    .replace(/\b\w/g, (c) => c.toUpperCase());

// The trail from Home to the page at `segments` (its route under
// src/app/(mo), e.g. ["devz", "xavieracademy"]). Each known route along the way
// adds a crumb; unknown segments are named from the URL and linked under the
// nearest known page.
export function breadcrumbsFor(segments: string[]): Crumb[] {
  const crumbs: Crumb[] = [{ name: "Home", url: SITE_URL }];

  // Long-form articles are served at /articles/<slug> (rewritten to
  // feed/<id>/articles/<slug>).
  if (segments[0] === "feed" && segments[2] === "articles" && segments[3]) {
    const feed = byRoute.get("feed")!;
    return [...crumbs, { name: feed.name, url: feed.url }, { name: humanize(segments[3]), url: `${SITE_URL}/articles/${segments[3]}` }];
  }

  let base = byRoute.get("")!;
  let extra: string[] = [];

  segments.forEach((segment, index) => {
    const route = segments.slice(0, index + 1).join("/");
    const known = byRoute.get(route);
    if (known) {
      base = known;
      extra = [];
      if (known.hidden) return;
      // Ecosystem products hang off Home › Mo ecosystem, not their folder.
      if (known.ecosystem) crumbs.splice(1, crumbs.length, { ...ECOSYSTEM });
      // Two routes can share a public address (e.g. josh and joxavier).
      if (crumbs[crumbs.length - 1].url !== known.url) crumbs.push({ name: known.name, url: known.url });
      return;
    }
    extra.push(segment);
    const parent = segments.slice(0, index).join("/");
    const name = parent === "feed" ? "Article" : humanize(segment);
    // A page whose address is a home-page section (e.g. /#services) has no
    // path to extend, so its children use their route on modevz.ca.
    const url = base.url.includes("#")
      ? `${SITE_URL}/${segments.slice(0, index + 1).map(encodeSegment).join("/")}`
      : `${base.url.replace(/\/$/, "")}/${extra.map(encodeSegment).join("/")}`;
    crumbs.push({ name, url });
  });

  return crumbs;
}

export function breadcrumbJsonLd(crumbs: Crumb[]) {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: crumbs.map((crumb, index) => ({
      "@type": "ListItem",
      position: index + 1,
      name: crumb.name,
      item: crumb.url,
    })),
  };
}

// Pages in the network list, in order; the sitemap also drops unindexed ones.
export const LISTED_PAGES = SITE_PAGES.filter((page) => page.listed !== false && !page.hidden && page.route !== "");
export const SITEMAP_PAGES = LISTED_PAGES.filter((page) => page.indexed !== false);
