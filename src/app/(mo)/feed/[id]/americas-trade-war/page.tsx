import { createFileRoute } from "@tanstack/react-router";
import Article from "./americas-trade-war/page.mdx";
import { articleMeta } from "./americas-trade-war/research-data";

const articlePath = "/americas-trade-war";

export const Route = createFileRoute("/americas-trade-war")({
  head: () => ({
    meta: [
      { title: `${articleMeta.shortTitle}: Mo's 2027 Economic Outlook — The Americas Trade War | Northstar` },
      { name: "description", content: articleMeta.description },
      { name: "author", content: articleMeta.author },
      { name: "keywords", content: "America trade war, US tariffs, trade policy, Digital Transform, economic security, Economic Outlook, strategic reserves" },
      { name: "robots", content: "index, follow, max-image-preview:large, max-snippet:-1" },
      { property: "og:title", content: articleMeta.title },
      { property: "og:description", content: articleMeta.description },
      { property: "og:type", content: "article" },
      { property: "og:url", content: articlePath },
      { property: "article:published_time", content: articleMeta.publishedTime },
      { property: "article:author", content: articleMeta.author },
      { property: "article:section", content: "Global Macro Research" },
      { name: "twitter:card", content: "summary" },
      { name: "twitter:title", content: articleMeta.title },
      { name: "twitter:description", content: articleMeta.description },
    ],
    links: [{ rel: "canonical", href: articlePath }],
    scripts: [
      {
        type: "application/ld+json",
        children: JSON.stringify({
          "@context": "https://schema.org",
          "@graph": [
            {
              "@type": "Article",
              headline: articleMeta.title,
              description: articleMeta.description,
              datePublished: articleMeta.publishedTime,
              dateModified: articleMeta.publishedTime,
              mainEntityOfPage: articlePath,
              author: { "@type": "Organization", name: articleMeta.author },
              publisher: { "@type": "Organization", name: "Mo" },
              about: ["United States trade policy", "Tariffs", "Supply-chain resilience", "Economic security"],
              keywords: "trade war, tariffs, economic security, supply chains, strategic reserves",
              inLanguage: "en",
              isAccessibleForFree: true,
            },
            {
              "@type": "BreadcrumbList",
              itemListElement: [
                { "@type": "ListItem", position: 1, name: "Mo", item: "/" },
                { "@type": "ListItem", position: 2, name: articleMeta.shortTitle, item: articlePath },
              ],
            },
          ],
        }),
      },
    ],
  }),
  component: Article,
});
