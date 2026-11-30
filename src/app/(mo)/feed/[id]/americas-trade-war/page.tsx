"use client";

import Article from "./article.mdx";
import { articleMeta } from "./research-data";

const articlePath = "/americas-trade-war";

const jsonLd = {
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
      about: [
        "United States trade policy",
        "Tariffs",
        "Supply-chain resilience",
        "Economic security",
      ],
      keywords:
        "trade war, tariffs, economic security, supply chains, strategic reserves",
      inLanguage: "en",
      isAccessibleForFree: true,
    },
    {
      "@type": "BreadcrumbList",
      itemListElement: [
        { "@type": "ListItem", position: 1, name: "Mo", item: "/" },
        {
          "@type": "ListItem",
          position: 2,
          name: articleMeta.shortTitle,
          item: articlePath,
        },
      ],
    },
  ],
};

export default function AmericasTradeWarPage() {
  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c"),
        }}
      />
      <Article />
    </>
  );
}