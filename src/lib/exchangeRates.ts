import type { Rates } from "@/lib/servicePrice";

// What one US dollar buys in each currency we price in, from Yahoo Finance.
// Read at most every five minutes. After a failure the last rates are kept
// for up to a day; without any, that currency is null and isn't offered.

const FRESH_MS = 5 * 60_000;
const KEEP_MS = 24 * 60 * 60_000;
type Quoted = "CAD" | "EUR" | "BTC";
// Each symbol, how to read it, and the range a sane answer falls in.
const SOURCES: Record<Quoted, { symbol: string; toRate: (price: number) => number; min: number; max: number }> = {
  CAD: { symbol: "CAD=X", toRate: (price) => price, min: 0.8, max: 2.5 },
  EUR: { symbol: "EUR=X", toRate: (price) => price, min: 0.5, max: 1.6 },
  BTC: { symbol: "BTC-USD", toRate: (price) => 1 / price, min: 1e-8, max: 1e-3 },
};
const cache = new Map<Quoted, { rate: number; at: number; triedAt: number }>();

async function readRate(currency: Quoted): Promise<number | null> {
  const hit = cache.get(currency);
  if (hit && Date.now() - hit.triedAt < FRESH_MS) return hit.rate;
  const source = SOURCES[currency];
  try {
    const response = await fetch(`https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(source.symbol)}?range=1d&interval=1d`, {
      headers: { "User-Agent": "Mozilla/5.0" },
      cache: "no-store",
      signal: AbortSignal.timeout(4_000),
    });
    if (!response.ok) throw new Error(`Yahoo returned ${response.status}`);
    const rate = source.toRate(Number((await response.json())?.chart?.result?.[0]?.meta?.regularMarketPrice));
    if (!(rate >= source.min && rate <= source.max)) throw new Error(`Unlikely ${currency} rate ${rate}`);
    cache.set(currency, { rate, at: Date.now(), triedAt: Date.now() });
    return rate;
  } catch (error: any) {
    console.error(`${currency} rate unavailable:`, error?.message || error);
    if (!hit || Date.now() - hit.at > KEEP_MS) return null;
    hit.triedAt = Date.now();
    return hit.rate;
  }
}

export async function getRates(): Promise<Rates> {
  const [CAD, EUR, BTC] = await Promise.all([readRate("CAD"), readRate("EUR"), readRate("BTC")]);
  return { USD: 1, CAD, EUR, BTC };
}
