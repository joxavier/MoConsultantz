"use client";
import { useEffect, useState } from "react";

// The browser's side of MoCoin's live price (server side: mocoinPrice.ts).

export type MoCoinLivePrice = {
  priceUsd: number;
  priceSol: number;
  solUsd: number;
  liquidityUsd: number | null;
  moReserve: number | null;
  solReserve: number | null;
  // Every MoCoin there is.
  supply: number | null;
  slot: number | null;
  source: "solana" | "dexscreener";
  pool: string;
  updatedAt: number;
  // Every source failed just now; this is the last good price.
  stale?: boolean;
};

const REFRESH_MS = 15_000;
// Without a newer price for this long, it's no longer called live. Counted
// from when it arrived, so a wrong clock on the visitor's device is harmless.
const LIVE_FOR_MS = 60_000;

type State = { price: MoCoinLivePrice | null; live: boolean };
const subscribers = new Set<(state: State) => void>();
let state: State = { price: null, live: false };
let arrivedAt = 0;
let timer: ReturnType<typeof setInterval> | null = null;

async function refresh() {
  if (document.hidden) return;
  try {
    const response = await fetch("/api/mocoin/price", { signal: AbortSignal.timeout(10_000) });
    if (!response.ok) throw new Error(String(response.status));
    const price: MoCoinLivePrice = await response.json();
    if (price.updatedAt !== state.price?.updatedAt) arrivedAt = Date.now();
    state = { price, live: !price.stale && Date.now() - arrivedAt < LIVE_FOR_MS };
  } catch {
    state = { ...state, live: state.live && Date.now() - arrivedAt < LIVE_FOR_MS };
  }
  subscribers.forEach((notify) => notify(state));
}

// One poll however many components on the page use it, paused while the tab
// is hidden.
export function useMoCoinPrice(): State {
  const [current, setCurrent] = useState<State>(state);
  useEffect(() => {
    subscribers.add(setCurrent);
    if (!timer) {
      timer = setInterval(refresh, REFRESH_MS);
      document.addEventListener("visibilitychange", refresh);
      refresh();
    } else {
      setCurrent(state);
    }
    return () => {
      subscribers.delete(setCurrent);
      if (!subscribers.size && timer) {
        clearInterval(timer);
        timer = null;
        document.removeEventListener("visibilitychange", refresh);
      }
    };
  }, []);
  return current;
}

// What a US dollar amount comes to in MoCoin, rounded to three figures
// ("14.8M"). Null without a price, or when it's more MoCoin than exists.
export function moCoinFor(usd: number, live: MoCoinLivePrice | null) {
  if (!live) return null;
  const amount = usd / live.priceUsd;
  if (!Number.isFinite(amount) || (live.supply && amount > live.supply)) return null;
  return new Intl.NumberFormat("en-US", { notation: "compact", maximumSignificantDigits: 3 }).format(amount);
}

type Quote = {
  c?: number;
  price?: number;
  change1h?: number;
  change4h?: number;
  change1d?: number;
  change7d?: number;
  change1m?: number;
  market?: { priceUsd: number | null; marketCap: number | null; fullyDilutedValue?: number | null; liquidity: number | null };
};

// Moves a MoCoin quote from /api/market-data on to the live price: the price,
// what's worked out from it, and the changes. Everything is scaled by how far
// the price moved, so it works in any display currency.
export function withLivePrice<T extends Quote>(quote: T, live: MoCoinLivePrice | null): T {
  const quoted = quote.market?.priceUsd;
  if (!live || !quoted || !quote.market) return quote;
  const factor = live.priceUsd / quoted;
  const scale = (value: number | null | undefined) => (typeof value === "number" ? value * factor : value);
  const change = (value: number | undefined) => (typeof value === "number" ? ((1 + value / 100) * factor - 1) * 100 : value);
  // Dollars to the quote's own currency.
  const perUsd = (quote.c || quote.price || quoted) / quoted;
  return {
    ...quote,
    c: scale(quote.c),
    price: scale(quote.price),
    change1h: change(quote.change1h),
    change4h: change(quote.change4h),
    change1d: change(quote.change1d),
    change7d: change(quote.change7d),
    change1m: change(quote.change1m),
    market: {
      ...quote.market,
      priceUsd: live.priceUsd,
      marketCap: scale(quote.market.marketCap),
      fullyDilutedValue: scale(quote.market.fullyDilutedValue),
      liquidity: live.liquidityUsd != null ? live.liquidityUsd * perUsd : quote.market.liquidity,
    },
  };
}
