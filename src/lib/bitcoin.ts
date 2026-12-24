import { randomInt } from "crypto";
import { signToken, verifyToken } from "@/lib/moAuth";

// Bitcoin payments to the owner's own address (BITCOIN_ADDRESS), confirmed by
// hand: the customer sees an exact BTC amount at the live price (with a few
// unique satoshis so each payment can be matched to its order), and the owner
// gets an email with a signed link to mark it paid once it arrives.

export const bitcoinAddress = () => (process.env.BITCOIN_ADDRESS || "").trim();
export const isBitcoinConfigured = () => /^(bc1[a-z0-9]{8,87}|[13][a-km-zA-HJ-NP-Z1-9]{25,34})$/.test(bitcoinAddress());

// How long a quote stands; the order is held this long for the payment.
export const BTC_QUOTE_MINUTES = 60;

async function fromCoinbase() {
  const response = await fetch("https://api.coinbase.com/v2/prices/BTC-USD/spot", { headers: { Accept: "application/json" } });
  if (!response.ok) throw new Error(`Coinbase ${response.status}`);
  return Number((await response.json())?.data?.amount);
}

async function fromKraken() {
  const response = await fetch("https://api.kraken.com/0/public/Ticker?pair=XBTUSD");
  if (!response.ok) throw new Error(`Kraken ${response.status}`);
  const result = (await response.json())?.result;
  const pair = result && (Object.values(result)[0] as any);
  return Number(pair?.c?.[0]);
}

export async function btcUsdPrice() {
  for (const source of [fromCoinbase, fromKraken]) {
    try {
      const price = await source();
      if (Number.isFinite(price) && price > 1000) return price;
    } catch (error: any) {
      console.error("BTC price source failed:", error?.message || error);
    }
  }
  throw new Error("No BTC price available");
}

export type BitcoinQuote = { address: string; btc: string; sats: number; usd: number; priceUsd: number; uri: string; expiresAt: string };

export async function quoteBitcoin(usd: number, label: string): Promise<BitcoinQuote> {
  if (!isBitcoinConfigured()) throw new Error("BITCOIN_ADDRESS is not set");
  const priceUsd = await btcUsdPrice();
  // Rounded to 100 sats, plus 1–99 unique sats to tell payments apart.
  const sats = Math.round((usd / priceUsd) * 1e6) * 100 + randomInt(1, 100);
  const btc = (sats / 1e8).toFixed(8);
  const address = bitcoinAddress();
  return {
    address,
    btc,
    sats,
    usd,
    priceUsd,
    uri: `bitcoin:${address}?amount=${btc}&label=${encodeURIComponent(label)}`,
    expiresAt: new Date(Date.now() + BTC_QUOTE_MINUTES * 60_000).toISOString(),
  };
}

// ---------- owner confirmation links ----------

// What a confirm link stands for: a booking (by id) or a MoPass purchase
// (carried in the link itself, since it isn't stored anywhere else).
export type BitcoinConfirm =
  | { k: "booking"; id: string; btc: string; x: number }
  | { k: "mopass"; email: string; name: string; tier: string; usd: number; btc: string; period: string; wallet?: string; x: number };

// Valid for 14 days.
type WithoutExpiry<T> = T extends unknown ? Omit<T, "x"> : never;
export const confirmToken = (payload: WithoutExpiry<BitcoinConfirm>) => signToken({ ...payload, x: Math.floor(Date.now() / 1000) + 14 * 86_400 } as any);
export const readConfirmToken = (token: string | null) => (token ? verifyToken<BitcoinConfirm>(token) : null);
