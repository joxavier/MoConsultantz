import type { ReactNode } from "react";
import type { Metadata } from "next";
import { articleMeta } from "./research-data";

const articlePath = "/americas-trade-war";

export const metadata: Metadata = {
  title: `${articleMeta.shortTitle}: Mo's 2027 Economic Outlook — The Americas Trade War | Global Digital Asset & Financial Infrastructure Outlook`,
  description: articleMeta.description,
  authors: [{ name: articleMeta.author }],
  keywords: [
    "America trade war",
    "US tariffs",
    "trade policy",
    "Digital Transform",
    "economic security",
    "Economic Outlook",
    "strategic reserves",
  ],
  robots: {
    index: true,
    follow: true,
    "max-image-preview": "large",
    "max-snippet": -1,
  },
  alternates: {
    canonical: articlePath,
  },
  openGraph: {
    title: articleMeta.title,
    description: articleMeta.description,
    type: "article",
    url: articlePath,
    publishedTime: articleMeta.publishedTime,
    authors: [articleMeta.author],
    section: "Global Macro Research",
  },
  twitter: {
    card: "summary",
    title: articleMeta.title,
    description: articleMeta.description,
  },
};

export default function AmericasTradeWarLayout({
  children,
}: {
  children: ReactNode;
}) {
  return children;
}