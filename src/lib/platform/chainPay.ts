import { randomInt } from "crypto";
import { Keypair } from "@solana/web3.js";

// Crypto payments for the payments service (src/lib/platform/payments.ts):
// the customer is quoted an exact amount at the live price, pays from any
// wallet to Mo's own address on that chain, and the payment is found on-chain
// automatically. How each chain's payment is matched to its order:
//   Solana (SOL, USDC): a Solana Pay reference key attached to the transfer.
//   XRP Ledger: a unique destination tag.
//   Sui and Bitcoin: a unique amount (the last few units differ per payment).
// Receiving addresses: SOLANA_PAY_ADDRESS, SUI_PAY_ADDRESS, XRP_PAY_ADDRESS,
// BITCOIN_ADDRESS (shared with the booking flow's Bitcoin option).

export type Chain = "solana" | "sui" | "xrp" | "btc";
export type ChainAsset = "sol" | "usdc" | "sui" | "xrp" | "btc";
export const CHAINS: Chain[] = ["solana", "sui", "xrp", "btc"];
export const isChain = (value: unknown): value is Chain => CHAINS.includes(value as Chain);

export const USDC_MINT = "EPjFWdd5AufqSSqeM2qN1xdybapC8G4wEGGkZwyTDt1v";

type AssetInfo = { chain: Chain; symbol: string; decimals: number; name: string; priceSymbol: string; krakenPair: string; step: bigint; uniqueUnits: number };
// step: amounts are rounded up to this many base units; uniqueUnits: up to
// this many extra units are added so amount alone tells payments apart.
export const ASSETS: Record<ChainAsset, AssetInfo> = {
  sol: { chain: "solana", symbol: "SOL", decimals: 9, name: "Solana", priceSymbol: "SOL", krakenPair: "SOLUSD", step: BigInt(10_000), uniqueUnits: 0 },
  usdc: { chain: "solana", symbol: "USDC", decimals: 6, name: "USDC on Solana", priceSymbol: "USDC", krakenPair: "", step: BigInt(1), uniqueUnits: 0 },
  sui: { chain: "sui", symbol: "SUI", decimals: 9, name: "Sui", priceSymbol: "SUI", krakenPair: "SUIUSD", step: BigInt(100_000), uniqueUnits: 99_999 },
  xrp: { chain: "xrp", symbol: "XRP", decimals: 6, name: "XRP", priceSymbol: "XRP", krakenPair: "XRPUSD", step: BigInt(1_000), uniqueUnits: 0 },
  btc: { chain: "btc", symbol: "BTC", decimals: 8, name: "Bitcoin", priceSymbol: "BTC", krakenPair: "XBTUSD", step: BigInt(100), uniqueUnits: 99 },
};
export const isChainAsset = (value: unknown): value is ChainAsset => typeof value === "string" && Object.prototype.hasOwnProperty.call(ASSETS, value);

export const DEFAULT_ASSET: Record<Chain, ChainAsset> = { solana: "usdc", sui: "sui", xrp: "xrp", btc: "btc" };
export const assetsFor = (chain: Chain) => (Object.keys(ASSETS) as ChainAsset[]).filter((asset) => ASSETS[asset].chain === chain);

const env = (name: string) => (process.env[name] || "").trim();
export function chainAddress(chain: Chain) {
  const value = { solana: env("SOLANA_PAY_ADDRESS"), sui: env("SUI_PAY_ADDRESS").toLowerCase(), xrp: env("XRP_PAY_ADDRESS"), btc: env("BITCOIN_ADDRESS") }[chain];
  const valid = {
    solana: /^[1-9A-HJ-NP-Za-km-z]{32,44}$/,
    sui: /^0x[0-9a-f]{64}$/,
    xrp: /^r[1-9A-HJ-NP-Za-km-z]{24,34}$/,
    btc: /^(bc1[a-z0-9]{8,87}|[13][a-km-zA-HJ-NP-Z1-9]{25,34})$/,
  }[chain];
  return valid.test(value) ? value : "";
}
export const chainsAvailable = () => CHAINS.filter((chain) => Boolean(chainAddress(chain)));

// How long the quoted price stands, and how long a payment is watched for.
export const QUOTE_MINUTES = 30;
export const WATCH_HOURS = 24;

// ---------- prices ----------

async function getJson(url: string, init?: RequestInit) {
  const response = await fetch(url, { ...init, headers: { Accept: "application/json", ...(init?.headers || {}) }, signal: AbortSignal.timeout(8000) });
  if (!response.ok) throw new Error(`${new URL(url).host} ${response.status}`);
  return response.json();
}

async function usdToFiat(fiat: string) {
  if (fiat === "usd") return 1;
  try {
    const rate = Number((await getJson("https://api.coinbase.com/v2/exchange-rates?currency=USD"))?.data?.rates?.[fiat.toUpperCase()]);
    if (rate > 0) return rate;
  } catch (error: any) {
    console.error("[chain-pay] Coinbase FX failed:", error?.message || error);
  }
  const result = (await getJson(`https://api.kraken.com/0/public/Ticker?pair=USD${fiat.toUpperCase()}`))?.result;
  const rate = Number((result && (Object.values(result)[0] as any))?.c?.[0]);
  if (rate > 0) return rate;
  throw new Error(`No USD/${fiat} rate`);
}

// One unit of the asset in the fiat currency.
export async function assetPrice(asset: ChainAsset, fiat: string): Promise<number> {
  const info = ASSETS[asset];
  if (asset === "usdc") return usdToFiat(fiat);
  try {
    const price = Number((await getJson(`https://api.coinbase.com/v2/prices/${info.priceSymbol}-${fiat.toUpperCase()}/spot`))?.data?.amount);
    if (price > 0) return price;
  } catch (error: any) {
    console.error(`[chain-pay] Coinbase ${info.symbol} price failed:`, error?.message || error);
  }
  const result = (await getJson(`https://api.kraken.com/0/public/Ticker?pair=${info.krakenPair}`))?.result;
  const usd = Number((result && (Object.values(result)[0] as any))?.c?.[0]);
  if (!(usd > 0)) throw new Error(`No ${info.symbol} price`);
  return usd * (await usdToFiat(fiat));
}

// ---------- quotes ----------

export type ChainQuote = {
  chain: Chain;
  asset: ChainAsset;
  address: string;
  units: string; // base units (lamports, MIST, drops, sats), as a string
  amount: string; // the same in whole coins, e.g. "0.12345"
  price: number; // one coin in the fiat currency at quote time
  fiat: string;
  expiresAt: string;
  reference?: string; // Solana Pay reference key
  destinationTag?: number; // XRP
};

export const formatUnits = (units: bigint, decimals: number) => {
  const text = units.toString().padStart(decimals + 1, "0");
  const whole = text.slice(0, -decimals) || "0";
  const fraction = text.slice(-decimals).replace(/0+$/, "");
  return fraction ? `${whole}.${fraction}` : whole;
};

// A fresh quote for `cents` of `fiat`. `taken` says whether a unique amount or
// destination tag is already used by another pending payment.
export async function quote(asset: ChainAsset, cents: number, fiat: string, taken: (field: "units" | "tag", value: string) => Promise<boolean>): Promise<ChainQuote> {
  const info = ASSETS[asset];
  const address = chainAddress(info.chain);
  if (!address) throw new Error(`No receiving address for ${info.name}`);
  const price = await assetPrice(asset, fiat);
  // Exact integer maths: units = ceil(cents / 100 / price * 10^decimals), rounded up to `step`.
  const scaled = BigInt(Math.ceil((cents / 100 / price) * 10 ** info.decimals));
  const base = ((scaled + info.step - BigInt(1)) / info.step) * info.step;
  const out: ChainQuote = { chain: info.chain, asset, address, units: "", amount: "", price, fiat, expiresAt: new Date(Date.now() + QUOTE_MINUTES * 60_000).toISOString() };

  for (let attempt = 0; attempt < 8; attempt++) {
    let units = base;
    if (info.uniqueUnits > 0) units += BigInt(randomInt(1, info.uniqueUnits + 1));
    if (info.uniqueUnits > 0 && (await taken("units", units.toString()))) continue;
    if (info.chain === "xrp") {
      const tag = randomInt(10_000, 2 ** 32 - 1);
      if (await taken("tag", String(tag))) continue;
      out.destinationTag = tag;
    }
    out.units = units.toString();
    out.amount = formatUnits(units, info.decimals);
    if (info.chain === "solana") out.reference = Keypair.generate().publicKey.toBase58();
    return out;
  }
  throw new Error("Couldn't find a unique amount; please try again");
}

// What the customer's wallet opens or scans.
export function paymentUri(q: ChainQuote, label: string, message: string) {
  if (q.chain === "solana") {
    const params = new URLSearchParams({ amount: q.amount, reference: q.reference!, label, message });
    if (q.asset === "usdc") params.set("spl-token", USDC_MINT);
    return `solana:${q.address}?${params.toString()}`;
  }
  if (q.chain === "btc") return `bitcoin:${q.address}?amount=${q.amount}&label=${encodeURIComponent(label)}`;
  if (q.chain === "xrp") return `${q.address}?dt=${q.destinationTag}&amount=${q.amount}`;
  return q.address;
}

// ---------- finding the payment on-chain ----------

export type Found = { tx: string; receivedUnits: bigint; final: boolean } | null;

async function rpc(url: string, method: string, params: unknown) {
  const data = await getJson(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }) });
  if (data?.error) throw new Error(`${method}: ${data.error.message || JSON.stringify(data.error)}`);
  return data.result;
}

const solanaRpc = () => env("SOLANA_RPC_URL") || "https://api.mainnet-beta.solana.com";
const suiRpc = () => env("SUI_RPC_URL") || "https://fullnode.mainnet.sui.io:443";
const xrplRpc = () => env("XRPL_RPC_URL") || "https://xrplcluster.com/";
const btcApis = () => [env("BITCOIN_API_URL") || "https://mempool.space/api", "https://blockstream.info/api"];

// Solana Pay: transactions that carry the reference key, then what they paid
// the receiving address (SOL balance, or its USDC token balance).
async function findSolana(q: ChainQuote): Promise<Found> {
  const signatures: { signature: string; err: unknown }[] = await rpc(solanaRpc(), "getSignaturesForAddress", [q.reference, { limit: 20, commitment: "confirmed" }]);
  for (const { signature, err } of signatures ?? []) {
    if (err) continue;
    const tx = await rpc(solanaRpc(), "getTransaction", [signature, { commitment: "confirmed", maxSupportedTransactionVersion: 0, encoding: "json" }]);
    if (!tx || tx.meta?.err) continue;
    let received = BigInt(0);
    if (q.asset === "sol") {
      const keys: string[] = [...(tx.transaction?.message?.accountKeys ?? []), ...(tx.meta?.loadedAddresses?.writable ?? []), ...(tx.meta?.loadedAddresses?.readonly ?? [])].map((key: any) => (typeof key === "string" ? key : key.pubkey));
      const index = keys.indexOf(q.address);
      if (index >= 0) received = BigInt(tx.meta.postBalances[index]) - BigInt(tx.meta.preBalances[index]);
    } else {
      const sum = (list: any[] | undefined) =>
        (list ?? []).filter((balance) => balance.owner === q.address && balance.mint === USDC_MINT).reduce((total: bigint, balance) => total + BigInt(balance.uiTokenAmount?.amount ?? "0"), BigInt(0));
      received = sum(tx.meta.postTokenBalances) - sum(tx.meta.preTokenBalances);
    }
    if (received > BigInt(0)) return { tx: signature, receivedUnits: received, final: true };
  }
  return null;
}

// XRP Ledger: validated payments to the address with this destination tag.
// delivered_amount, not Amount, so a partial payment can't pass as full.
async function findXrp(q: ChainQuote, since: number): Promise<Found> {
  const result = await rpc(xrplRpc(), "account_tx", [{ account: q.address, ledger_index_min: -1, ledger_index_max: -1, limit: 200, forward: false }]);
  for (const entry of result?.transactions ?? []) {
    const tx = entry.tx ?? entry.tx_json;
    if (!entry.validated || !tx || tx.TransactionType !== "Payment" || tx.Destination !== q.address || Number(tx.DestinationTag) !== q.destinationTag) continue;
    if (entry.meta?.TransactionResult !== "tesSUCCESS") continue;
    const delivered = entry.meta.delivered_amount ?? entry.meta.DeliveredAmount;
    if (typeof delivered !== "string") continue; // an issued currency, not XRP
    if ((Number(tx.date) + 946_684_800) * 1000 < since) continue;
    return { tx: tx.hash ?? entry.hash, receivedUnits: BigInt(delivered), final: true };
  }
  return null;
}

// Sui: recent transactions to the address with exactly the quoted SUI.
async function findSui(q: ChainQuote, since: number): Promise<Found> {
  const page = await rpc(suiRpc(), "suix_queryTransactionBlocks", [{ filter: { ToAddress: q.address }, options: { showBalanceChanges: true, showEffects: true } }, null, 50, true]);
  for (const tx of page?.data ?? []) {
    if (tx.effects?.status?.status !== "success" || Number(tx.timestampMs ?? 0) < since) continue;
    const change = (tx.balanceChanges ?? []).find(
      (item: any) => String(item.owner?.AddressOwner ?? "").toLowerCase() === q.address && item.coinType === "0x2::sui::SUI" && String(item.amount) === q.units,
    );
    if (change) return { tx: tx.digest, receivedUnits: BigInt(change.amount), final: true };
  }
  return null;
}

// Bitcoin: an output of exactly the quoted sats to the address; final once
// it has a confirmation.
async function findBtc(q: ChainQuote, since: number): Promise<Found> {
  let lastError: unknown;
  for (const api of btcApis()) {
    try {
      const txs: any[] = await getJson(`${api}/address/${q.address}/txs`);
      for (const tx of txs) {
        const confirmed = Boolean(tx.status?.confirmed);
        if (confirmed && Number(tx.status.block_time) * 1000 < since) continue;
        const output = (tx.vout ?? []).find((out: any) => out.scriptpubkey_address === q.address && String(out.value) === q.units);
        if (output) return { tx: tx.txid, receivedUnits: BigInt(output.value), final: confirmed };
      }
      return null;
    } catch (error) {
      lastError = error;
    }
  }
  throw lastError;
}

// Looks for the payment. `since` is the payment's creation time (ms); older
// transactions never count.
export function findChainPayment(q: ChainQuote, since: number): Promise<Found> {
  const from = since - 60_000;
  if (q.chain === "solana") return findSolana(q);
  if (q.chain === "xrp") return findXrp(q, from);
  if (q.chain === "sui") return findSui(q, from);
  return findBtc(q, from);
}
