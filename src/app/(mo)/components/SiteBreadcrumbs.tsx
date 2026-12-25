"use client";

import { useSelectedLayoutSegments } from "next/navigation";
import { breadcrumbJsonLd, breadcrumbsFor } from "@/lib/siteMap";

// Pages that render their own breadcrumbs at the top (src/lib/mocoinSeo.ts).
const OWN_BREADCRUMBS = new Set(["vestmentz/mocoin", "vestmentz/mocoin/strategicReserve"]);

// The breadcrumb trail on every Mo page, shown above the footer and sent as
// BreadcrumbList structured data. It reads the page's route rather than its
// URL, so a subdomain page (e.g. xavieracademy.modevz.ca, route
// devz/xavieracademy) gets the same trail as on modevz.ca, linking back up
// to MoDevz and Home. Must stay in src/app/(mo)/layout.tsx: the segments are
// read relative to the layout that renders it.
export default function SiteBreadcrumbs() {
  const segments = useSelectedLayoutSegments().filter((segment) => !segment.startsWith("(") && !segment.startsWith("__"));
  const route = segments.join("/");
  if (!segments.length || OWN_BREADCRUMBS.has(route)) return null;

  const crumbs = breadcrumbsFor(segments);

  return (
    <nav aria-label="Breadcrumb" style={{ background: "#0a0a0a", borderTop: "1px solid #222222", padding: "14px 20px" }}>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbJsonLd(crumbs)).replace(/</g, "\\u003c") }} />
      <ol style={{ maxWidth: "1200px", margin: "0 auto", display: "flex", flexWrap: "wrap", alignItems: "center", gap: "6px 8px", fontSize: "0.875rem", color: "#a0a0a0", listStyle: "none", padding: 0 }}>
        {crumbs.map((crumb, index) => {
          const last = index === crumbs.length - 1;
          return (
            <li key={`${index}-${crumb.url}`} style={{ display: "flex", alignItems: "center", gap: "8px" }}>
              {last ? (
                <span aria-current="page" style={{ color: "#ffffff", fontWeight: 600 }}>{crumb.name}</span>
              ) : (
                <>
                  <a href={crumb.url} style={{ color: "#a0a0a0", textDecoration: "none" }}>{crumb.name}</a>
                  <span aria-hidden="true" style={{ opacity: 0.5 }}>›</span>
                </>
              )}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
