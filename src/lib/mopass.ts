// MoPass: recurring MoCoin buys, paid by card through Stripe Checkout.
// Shared by the form (src/app/(mo)/vestmentz/mocoin/MoPassCheckout.tsx) and
// the server (/api/mopass/checkout), so both apply the same rules.
//
// The customer picks a tier, an amount of at least MIN_AMOUNT and a billing
// period. Every period they pay that amount plus SERVICE_FEE, in USD.

export const CURRENCY = "usd";
export const MIN_AMOUNT = 300;
export const MAX_AMOUNT = 100_000;
export const SERVICE_FEE = 20;

export const TIERS = [
  { key: "pioneer", name: "Pioneer", requirement: "10,000 MoCoin" },
  { key: "builder", name: "Builder", requirement: "50,000 MoCoin" },
  { key: "executive", name: "Executive", requirement: "250,000 MoCoin" },
] as const;
export type TierKey = (typeof TIERS)[number]["key"];

export type Interval = "day" | "week" | "month" | "year";

// Stripe allows a billing period of at most three years.
export const MAX_COUNT: Record<Interval, number> = { day: 1095, week: 156, month: 36, year: 3 };

export const PERIOD_PRESETS: { key: string; label: string; interval: Interval; count: number }[] = [
  { key: "weekly", label: "Weekly", interval: "week", count: 1 },
  { key: "biweekly", label: "Every 2 weeks", interval: "week", count: 2 },
  { key: "monthly", label: "Monthly", interval: "month", count: 1 },
  { key: "quarterly", label: "Every 3 months", interval: "month", count: 3 },
  { key: "yearly", label: "Yearly", interval: "year", count: 1 },
];

export type MoPassOrder = { tier: TierKey; amount: number; interval: Interval; intervalCount: number; wallet?: string };

export const toCents = (amount: number) => Math.round(amount * 100);

export const formatUsd = (amount: number) =>
  new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format(amount);

export function periodLabel(interval: Interval, count: number) {
  const preset = PERIOD_PRESETS.find((entry) => entry.interval === interval && entry.count === count);
  if (preset) return preset.label.toLowerCase();
  return count === 1 ? `every ${interval}` : `every ${count} ${interval}s`;
}

// The order, or a message saying what to fix.
export function validateOrder(input: any): { order: MoPassOrder } | { error: string } {
  const tier = TIERS.find((entry) => entry.key === input?.tier)?.key;
  if (!tier) return { error: "Choose a MoPass tier." };

  const amount = Number(input?.amount);
  if (!Number.isFinite(amount)) return { error: "Enter an amount." };
  if (Math.abs(amount * 100 - Math.round(amount * 100)) > 1e-6) {
    return { error: "Use at most two decimal places." };
  }
  if (amount < MIN_AMOUNT) return { error: `The minimum is ${formatUsd(MIN_AMOUNT)} per period.` };
  if (amount > MAX_AMOUNT) return { error: `The maximum is ${formatUsd(MAX_AMOUNT)} per period.` };

  const interval = input?.interval as Interval;
  if (!(interval in MAX_COUNT)) return { error: "Choose how often to buy." };
  const intervalCount = Number(input?.intervalCount);
  if (!Number.isInteger(intervalCount) || intervalCount < 1 || intervalCount > MAX_COUNT[interval]) {
    return { error: `Choose between 1 and ${MAX_COUNT[interval]} ${interval}s.` };
  }

  const wallet = typeof input?.wallet === "string" && input.wallet.trim() ? input.wallet.trim() : undefined;
  return { order: { tier, amount, interval, intervalCount, wallet } };
}
