// Fixed-scope consulting plans shown on /plans. Prices are set in
// MoCoin and shown in money at its live price (MoCoinAmount.tsx); descriptions match the /start recommendations in
// src/lib/intake.ts.
export type ConsultingPlan = {
  slug: string;
  name: string;
  eyebrow: string;
  mocoin: number;
  summary: string;
};

export const consultingPlans: ConsultingPlan[] = [
  {
    slug: "technical-clarity",
    name: "Technical Clarity Sprint",
    eyebrow: "2 weeks",
    mocoin: 14_800_000,
    summary: "A 2-week diagnostic that turns your bottleneck into a decision-ready plan, with one quick win delivered along the way.",
  },
  {
    slug: "growth-systems",
    name: "Growth Systems Build",
    eyebrow: "4-6 weeks",
    mocoin: 29_600_000,
    summary: "A 4-6 week build for a priority website, workflow automation, or internal tool, with SEO and analytics included.",
  },
  {
    slug: "digital-transformation",
    name: "Digital Transformation Partnership",
    eyebrow: "8-12 weeks",
    mocoin: 59_200_000,
    summary: "An 8-12 week partnership covering strategy, build, launch, and team adoption for a multi-system transformation.",
  },
];
