import servicesData from "@/app/(mo)/services/services.json";

// Everything Mo offers, in one place. Engagements (what we do, the fixed-scope
// plans, bookable sessions, FAQ) live on /plans ("Services & plans"); each
// branch's service areas live with the branch in the home page's ecosystem
// section. Replaces the old /technical-consulting and /services/* pages.

export const CAPABILITIES: [title: string, description: string][] = [
  ["Technology roadmap", "Clarify priorities, dependencies, costs, risks, and the sequence that creates value fastest."],
  ["Automation & custom software", "Practical systems that reduce repetitive work, connect your tools, and make growth easier to manage."],
  ["Web & internal systems", "Customer-facing sites and internal tools planned and built around real operating needs."],
  ["Cybersecurity & resilience", "Practical gaps in access, data protection and continuity, and the highest-value steps to close them."],
  ["Digital marketing", "SEO, generative-search visibility, analytics, and conversion tracking that turn traffic into qualified leads."],
  ["Blockchain & digital assets", "Solana tokens, wallets and smart contracts, built and reviewed for your business."],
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
  ["How is pricing shown?", "Plans and sessions have a fixed US dollar price, shown in MoCoin at its live price. You pay the US dollar price at checkout, or its equivalent in your local currency. Single sessions can be paid by card, PayPal or Bitcoin."],
  ["Where do you work?", "Remotely across Canada and the United States, with local availability in the Waterloo and Toronto region."],
];

type ServiceGroup = { description: string; services: { service: string; features: string[] }[] };
const groups = servicesData as Record<string, ServiceGroup>;

// Service areas per branch, keyed by branch name (MO_BRANCHES titles).
export const BRANCH_SERVICE_AREAS: Record<string, { area: string; features: string[] }[]> = Object.fromEntries(
  Object.entries(groups).map(([branch, group]) => [branch, group.services.map((s) => ({ area: s.service, features: s.features }))]),
);
