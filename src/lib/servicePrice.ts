// Service prices are set in MoCoin and converted to money at MoCoin's live
// pool price. Shared by the pages and the checkout, so what's shown is what's
// charged.

export const CURRENCIES = ["USD", "CAD", "EUR", "BTC"] as const;
export type Currency = (typeof CURRENCIES)[number];
// What a card can be charged in.
export type CardCurrency = Exclude<Currency, "BTC">;

export const isCurrency = (value: unknown): value is Currency => CURRENCIES.includes(value as Currency);

// How much of each currency one US dollar buys; null when unknown.
export type Rates = Record<Currency, number | null>;

const EURO_COUNTRIES = "AT BE BG CY DE EE ES FI FR GR HR IE IT LT LU LV MT NL PT SI SK AD MC ME SM VA XK".split(" ");
export const currencyFor = (country: string | null): Currency => (country === "CA" ? "CAD" : country && EURO_COUNTRIES.includes(country) ? "EUR" : "USD");

// A MoCoin price in a currency: whole dollars or euros, or bitcoin to four
// figures. Null when it can't be worked out.
export function convertMoCoin(mocoin: number, moCoinUsd: number | null | undefined, currency: Currency, rates: Rates | null | undefined): number | null {
  const rate = currency === "USD" ? 1 : rates?.[currency];
  if (!moCoinUsd || !rate) return null;
  const amount = mocoin * moCoinUsd * rate;
  return currency === "BTC" ? Number(amount.toPrecision(4)) : Math.round(amount);
}

export function formatMoney(amount: number, currency: Currency) {
  if (currency === "BTC") return `₿${amount.toLocaleString("en-US", { maximumFractionDigits: 8 })}`;
  return `${{ USD: "US$", CAD: "C$", EUR: "€" }[currency]}${amount.toLocaleString("en-US")}`;
}

// "14.8M MoCoin", "740,000 MoCoin".
export const formatMoCoin = (amount: number) =>
  `${amount >= 1e6 ? new Intl.NumberFormat("en-US", { notation: "compact", maximumFractionDigits: 2 }).format(amount) : amount.toLocaleString("en-US")} MoCoin`;
