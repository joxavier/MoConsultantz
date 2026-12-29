"use client";
import { useMoCoinPrice } from "@/lib/mocoinLive";
import { CURRENCIES, convertMoCoin, formatMoCoin, formatMoney, type Currency } from "@/lib/servicePrice";
import LivePriceNote from "./LivePriceNote";
import { useCurrency } from "./useCurrency";

// A service's price: set in MoCoin, with what that comes to in the visitor's
// currency at the live pool price. Only MoCoin shows until that has loaded.

// Converts a MoCoin price for display: into `currency`, or the visitor's own.
export function useServiceMoney() {
  const { price } = useMoCoinPrice();
  const [currency] = useCurrency();
  return (mocoin: number, inCurrency: Currency = currency) => {
    const wanted = convertMoCoin(mocoin, price?.servicePriceUsd, inCurrency, price?.rates);
    if (wanted != null) return { amount: wanted, currency: inCurrency, text: formatMoney(wanted, inCurrency) };
    // A currency without a rate falls back to dollars.
    const usd = convertMoCoin(mocoin, price?.servicePriceUsd, "USD", price?.rates);
    return usd == null ? null : { amount: usd, currency: "USD" as Currency, text: formatMoney(usd, "USD") };
  };
}

export default function MoCoinAmount({ mocoin, size = "row", from = false }: { mocoin: number; size?: "plan" | "row" | "inline"; from?: boolean }) {
  const money = useServiceMoney()(mocoin);
  if (!mocoin) return size === "inline" ? <>Free</> : <span className="block font-semibold">Free</span>;
  const [number, unit] = formatMoCoin(mocoin).split(" ");

  if (size === "inline") return <>{formatMoCoin(mocoin)}{money && <span className="whitespace-nowrap">{` (≈ ${money.text})`}</span>}</>;
  if (size === "plan") {
    return (
      <>
        <p className="mt-5 text-4xl font-bold tabular-nums">
          {from && <span className="text-lg font-semibold text-zinc-400">From </span>}
          {number} <span className="text-lg text-zinc-400">{unit}</span>
        </p>
        <p className="mt-2 min-h-7 text-lg tabular-nums text-zinc-300">{money && `≈ ${money.text}`}</p>
      </>
    );
  }
  return (
    <span className="block text-right tabular-nums">
      <span className="block font-semibold">{formatMoCoin(mocoin)}</span>
      <span className="block min-h-5 text-sm font-normal opacity-65">{money && `≈ ${money.text}`}</span>
    </span>
  );
}

export function CurrencyPicker({ className = "" }: { className?: string }) {
  const { price } = useMoCoinPrice();
  const [currency, choose] = useCurrency();
  return (
    <div role="radiogroup" aria-label="Show prices in" className={`inline-flex rounded-full border border-white/20 p-1 text-sm font-semibold ${className}`}>
      {CURRENCIES.filter((entry) => !price || price.rates?.[entry]).map((entry) => (
        <button
          key={entry}
          type="button"
          role="radio"
          aria-checked={entry === currency}
          onClick={() => choose(entry)}
          className={`min-h-9 rounded-full px-3.5 transition-colors ${entry === currency ? "bg-white text-black" : "text-white/75 hover:text-white"}`}
        >
          {entry}
        </button>
      ))}
    </div>
  );
}

export function MoCoinRateNote({ className = "" }: { className?: string }) {
  const { price, live } = useMoCoinPrice();
  return <LivePriceNote price={price} live={live} className={className} />;
}
