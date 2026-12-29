import servicesData from "@/app/(mo)/services/services.json";

// Everything Mo offers, in one place. Engagements (what we do, the fixed-scope
// plans, bookable sessions, FAQ) live on /plans ("Services & plans"); each
// branch's service areas live with the branch in the home page's ecosystem
// section. Replaces the old /technical-consulting and /services/* pages.

export const CAPABILITIES: [title: string, description: string][] = [
  ["Technology roadmap", "Clarify priorities, dependencies, costs, risks, and the sequence that creates value fastest."],
  ["Automation & custom software", "Practical systems that reduce repetitive work, connect your tools, and make growth easier to manage."],
  ["Web & internal systems", "Customer-facing sites and internal tools planned and built around real operating needs."],
  ["Cybersecurity & quantum readiness", "Practical gaps in access, data protection and continuity, and a plan to move your encryption to quantum-safe standards."],
  ["Digital marketing", "SEO, generative-search visibility, analytics, and conversion tracking that turn traffic into qualified leads."],
  ["Smart contracts & digital assets", "Smart contracts, tokens and wallets on Solana and EVM chains, built and security-reviewed for your business."],
];

// The specialist services on /plans. `from` is the starting price in MoCoin
// (the Technical Clarity Sprint, where these engagements begin); without one,
// it isn't on sale yet.
// Ank isn't live and has no post-quantum cryptography yet, so its copy must
// say "planned" until both change (see its own disclaimer, devz/ank/page.tsx).
export type SpecialistService = {
  slug: string;
  name: string;
  eyebrow: string;
  summary: string;
  includes: string[];
  from?: number;
  cta: { label: string; href: string };
  more?: { label: string; href: string };
};

export const SPECIALIST_SERVICES: SpecialistService[] = [
  {
    slug: "cybersecurity",
    name: "Cybersecurity",
    eyebrow: "Protect the business",
    summary: "Find the gaps that matter most, close them, and get ready for quantum-safe encryption before you have to.",
    includes: [
      "Security review of accounts, devices, cloud and data",
      "Access, backup and incident response plan",
      "Quantum readiness: where you rely on today's encryption, and a plan to move to NIST's post-quantum standards",
      "Hands-on fixes and team training",
    ],
    from: 14_800_000,
    cta: { label: "Book a free security call", href: "/book" },
  },
  {
    slug: "smart-contracts",
    name: "Smart contracts",
    eyebrow: "Solana and EVM chains",
    summary: "Contracts scoped, built and tested around a real business process, or a second look at the ones you have.",
    includes: [
      "Smart contract design and development",
      "Token launch engineering",
      "Security review of existing contracts",
      "Wallet, payment and multisig integration",
    ],
    from: 14_800_000,
    cta: { label: "Book a free contract call", href: "/book" },
    more: { label: "More about smart contracts", href: "/vestmentz/smart-contracts" },
  },
  {
    slug: "business-accounts",
    name: "Business accounts by Ank",
    eyebrow: "Early access",
    summary: "One digital account for Canadian small businesses to get paid, pay suppliers and stay tax-ready, being designed for quantum-safe security.",
    includes: [
      "Payments, team cards and invoicing",
      "Team approvals for money going out",
      "GST/HST set aside as you earn",
      "Quantum-safe encryption on the roadmap",
    ],
    cta: { label: "Get early access", href: "https://ank.modevz.ca/signin" },
    more: { label: "More about Ank", href: "https://ank.modevz.ca" },
  },
];

export const PROCESS: [step: string, description: string][] = [
  ["Discover", "Define the outcome and urgency."],
  ["Diagnose", "Review workflows, systems, data, and risk."],
  ["Prioritize", "Rank actions by value and effort."],
  ["Implement", "Execute a defined sprint or support your team."],
];

export const SERVICE_FAQS: [question: string, answer: string][] = [
  ["Who is Mo best suited for?", "Founder-led companies and small or growing organizations with an urgent operational or technology problem but no need for a full-time technical executive."],
  ["When should a small business hire a technical consultant?", "When a technology decision affects revenue, operating costs, customer experience, security, or the ability to scale, and your team needs objective guidance or implementation capacity."],
  ["What does the first engagement look like?", "Most start with a free 30-minute call, then a focused diagnostic such as the Technical Clarity Sprint: we define the problem, review current systems, and deliver a prioritized plan."],
  ["Do you only provide recommendations?", "No. Engagements can move from strategy into hands-on delivery: websites, internal tools, workflow automation, integrations, security improvements, and digital marketing."],
  ["How is pricing shown?", "Plans and sessions are priced in MoCoin and converted at its live price to US dollars, Canadian dollars, euros or bitcoin. You pay the converted amount at checkout. Single sessions can be paid by card, PayPal or Bitcoin."],
  ["What is quantum-safe security, and do I need it?", "Future quantum computers could break much of today\u2019s encryption, and data stolen now could be read then. NIST has published post-quantum standards to replace it. We find where your business depends on the older methods and plan the move, starting with data that has to stay private for years."],
  ["Is Ank available, and is it quantum-safe?", "Not yet. Ank is in early access: it isn\u2019t accepting deposits, and accounts depend on regulatory approvals and partners. Quantum-safe encryption is planned, not in place today."],
  ["Where do you work?", "Remotely across Canada and the United States, with local availability in the Waterloo and Toronto region."],
];

type ServiceGroup = { description: string; services: { service: string; features: string[] }[] };
const groups = servicesData as Record<string, ServiceGroup>;

// Service areas per branch, keyed by branch name (MO_BRANCHES titles).
export const BRANCH_SERVICE_AREAS: Record<string, { area: string; features: string[] }[]> = Object.fromEntries(
  Object.entries(groups).map(([branch, group]) => [branch, group.services.map((s) => ({ area: s.service, features: s.features }))]),
);
