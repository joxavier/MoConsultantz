import { LISTED_PAGES, OTHER_SITES } from "@/lib/siteMap";

// Links to every public Mo site and subdomain, on every page, so visitors and
// search engines can find them from anywhere. The list comes from
// src/lib/siteMap.ts.
export default function MoNetwork() {
  const sites = [...LISTED_PAGES.map((page) => ({ name: page.name, url: page.url, description: page.description })), ...OTHER_SITES];

  return (
    <section aria-labelledby="mo-network" style={{ background: "#0a0a0a", borderTop: "1px solid #222222", padding: "32px 20px" }}>
      <div style={{ maxWidth: "1200px", margin: "0 auto" }}>
        <h2 id="mo-network" style={{ color: "#ffffff", fontFamily: "Anton, sans-serif", fontSize: "1.25rem", fontWeight: "bold", marginBottom: "16px" }}>
          The Mo network
        </h2>
        <ul style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(160px, 1fr))", gap: "12px 24px", listStyle: "none", padding: 0, margin: 0 }}>
          {sites.map((site) => (
            <li key={site.url}>
              <a href={site.url} style={{ color: "#ffffff", textDecoration: "none", fontWeight: 600, fontSize: "0.95rem" }}>
                {site.name}
              </a>
              <span style={{ display: "block", color: "#8a8a8a", fontSize: "0.8rem", fontFamily: "monospace", wordBreak: "break-all" }}>
                {site.url.replace(/^https:\/\//, "")}
              </span>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
