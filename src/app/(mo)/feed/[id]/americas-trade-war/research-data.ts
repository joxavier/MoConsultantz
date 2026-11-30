import type {
  Highlight,
  PerformanceMetric,
  Reserve,
  ResearchSource,
  Scenario,
  TimelineEvent,
} from "@/components/research/types";

// Update this file as the report develops. The public page reads every section
// from these collections, so article details do not need to be edited in components.
export const articleMeta = {
  title: "America’s Trade War: The New Economics of Security",
  shortTitle: "America’s Trade War",
  description:
    "A forthcoming briefing on US tariffs, supply-chain resilience, asset scenarios, and economic security. Publishing 7 January 2027.",
  published: "7 January 2027",
  publishedTime: "2027-01-07",
  readTime: "Full report forthcoming",
  author: "Northstar Macro Desk",
};

export const highlights: Highlight[] = [
  {
    value: "01",
    label: "Trade policy",
    description: "Tariffs, export controls, and the policy architecture governing strategic trade.",
  },
  {
    value: "02",
    label: "Economic performance",
    description: "The transmission channels linking trade friction to costs, investment, and growth.",
  },
  {
    value: "03",
    label: "Asset behavior",
    description: "A scenario framework for considering equities, commodities, gold, and the dollar.",
  },
  {
    value: "04",
    label: "Strategic reserves",
    description: "The energy, material, productive, and financial buffers behind economic resilience.",
  },
];

// Intentionally empty before publication. Components render accessible upcoming states.
export const timeline: TimelineEvent[] = [];
export const performanceMetrics: PerformanceMetric[] = [];
export const scenarios: Scenario[] = [];

export const assetLabels = {
  equities: { label: "US equities", shortLabel: "Equities" },
  industrials: { label: "Industrial metals", shortLabel: "Metals" },
  gold: { label: "Gold", shortLabel: "Gold" },
  dollar: { label: "US dollar", shortLabel: "Dollar" },
} as const;

export const reserves: Reserve[] = [
  {
    number: "01",
    title: "Energy security",
    category: "FLOW RESERVE",
    description: "The diversity and reliability of energy supply available to the productive economy.",
    priority: "Foundational",
  },
  {
    number: "02",
    title: "Critical inputs",
    category: "MATERIAL RESERVE",
    description: "The minerals, components, and processing capacity required by strategic industries.",
    priority: "Critical",
  },
  {
    number: "03",
    title: "Productive capacity",
    category: "CAPABILITY RESERVE",
    description: "The engineering skill, fabrication, and logistics that turn policy goals into output.",
    priority: "Strategic",
  },
  {
    number: "04",
    title: "Financial depth",
    category: "LIQUIDITY RESERVE",
    description: "The capital-market capacity available to finance adaptation and absorb disruption.",
    priority: "Foundational",
  },
];

export const sources: ResearchSource[] = [
  {
    publisher: "Office of the US Trade Representative",
    title: "Trade policy, agreements, and enforcement resources",
    date: "Primary source collection",
    url: "https://ustr.gov/",
  },
  {
    publisher: "Federal Reserve Board",
    title: "Economic research and data resources",
    date: "Primary source collection",
    url: "https://www.federalreserve.gov/econres.htm",
  },
  {
    publisher: "International Energy Agency",
    title: "Energy security and critical minerals research",
    date: "Research collection",
    url: "https://www.iea.org/topics/critical-minerals",
  },
];
