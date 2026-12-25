import type { MetadataRoute } from "next";
import { OTHER_SITES, SITEMAP_PAGES, SITE_URL } from "@/lib/siteMap";

// Every public Mo page, subdomains included (src/lib/siteMap.ts), plus the
// articles. Listing subdomain URLs here is fine for Google when modevz.ca is
// verified in Search Console as a Domain property, which covers them all.
const PRIORITY: Record<string, number> = {
  "technical-consulting": 0.95,
  plans: 0.9,
  devz: 0.9,
  consultantz: 0.9,
  "vestmentz/mocoin": 0.85,
  "vestmentz/smart-contracts": 0.85,
  "devz/xavieracademy": 0.8,
  "devz/ank": 0.8,
};

const ARTICLES = ["/feed/3", "/feed/6", "/feed/11", "/feed/12", "/articles/tech-adoption-cycle"];

export default function sitemap(): MetadataRoute.Sitemap {
  const pages = SITEMAP_PAGES.filter((page) => !page.url.includes("#")).map((page) => ({
    url: page.url,
    changeFrequency: page.route === "vestmentz/mocoin" ? ("daily" as const) : ("monthly" as const),
    priority: PRIORITY[page.route] ?? 0.7,
  }));
  return [
    { url: SITE_URL, changeFrequency: "weekly", priority: 1 },
    ...pages,
    ...ARTICLES.map((path) => ({ url: `${SITE_URL}${path}`, changeFrequency: "yearly" as const, priority: 0.6 })),
    ...OTHER_SITES.map((site) => ({ url: site.url, changeFrequency: "monthly" as const, priority: 0.6 })),
  ];
}
