import servicesData from "@/app/(mo)/services/services.json";

// Everything Mo offers, in one place. Engagements (what we do, the fixed-scope
// plans, bookable sessions, FAQ) live on /plans ("Services & plans"); each
// branch's service areas live with the branch in the home page's ecosystem
// section. Replaces the old /technical-consulting and /services/* pages.

// `id` is the card's anchor on /plans; `link` is where to read more.
// Ank's identity (Mo ID) is live. Its business accounts aren't, and nothing in
// Ank uses post-quantum cryptography yet, so copy must not claim either.
export type Capability = { id: string; title: string; description: string; link?: { label: string; href: string } };

export const CAPABILITIES: Capability[] = [
  { id: "roadmap", title: "Technology roadmap", description: "Clarify priorities, dependencies, costs, risks, and the sequence that creates value fastest." },
  { id: "software", title: "Websites, software & automation", description: "Customer-facing sites, internal tools and automations that connect your systems and cut repetitive work." },
  { id: "cybersecurity", title: "Cybersecurity & quantum readiness", description: "Close the gaps in access, data protection and backups, and plan your move to quantum-safe encryption." },
  { id: "smart-contracts", title: "Smart contracts & digital assets", description: "Smart contracts, tokens and wallets on Solana and EVM chains, built and security-reviewed.", link: { label: "See the Metaparlour case study", href: "/vestmentz/smart-contracts#metaparlour" } },
  { id: "ank", title: "Digital identity by Ank", description: "One sign-in for your business across four blockchains, with a quantum check on every wallet. Business accounts are in early access.", link: { label: "See Ank", href: "https://ank.modevz.ca" } },
  { id: "marketing", title: "Digital marketing", description: "SEO, generative-search visibility, analytics, and conversion tracking that turn traffic into qualified leads." },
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
  ["What is Ank, and is it quantum-safe?", "Ank manages your business\u2019s digital identity: one sign-in for your Solana, Sui, XRP Ledger and Bitcoin wallets, with a check of which ones a future quantum computer could put at risk. It doesn\u2019t make those wallets quantum-safe; the blockchains themselves have to upgrade. Ank\u2019s business accounts are in early access and aren\u2019t accepting deposits."],
  ["Where do you work?", "Remotely across Canada and the United States, with local availability in the Waterloo and Toronto region."],
];

type ServiceGroup = { description: string; services: { service: string; features: string[] }[] };
const groups = servicesData as Record<string, ServiceGroup>;

// Service areas per branch, keyed by branch name (MO_BRANCHES titles).
export const BRANCH_SERVICE_AREAS: Record<string, { area: string; features: string[] }[]> = Object.fromEntries(
  Object.entries(groups).map(([branch, group]) => [branch, group.services.map((s) => ({ area: s.service, features: s.features }))]),
);
