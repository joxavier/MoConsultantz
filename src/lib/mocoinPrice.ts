import { unstable_cache } from "next/cache";
import treasuryConfig from "@/data/treasuryConfig.json";
import { getRates } from "@/lib/exchangeRates";
import type { MoCoinLivePrice } from "@/lib/mocoinLive";

// MoCoin's live price, read straight from its liquidity pool on Solana: the
// MoCoin and SOL the pool holds give the price in SOL, and Raydium's main
// SOL/USDC pool gives SOL in dollars. Everything is read in one RPC call, so
// it all belongs to the same block. If Solana can't be read, DexScreener's
// last trade in the same pool stands in (`source` says which).
//
// The pool is small enough that a trade of a few dollars moves it, so services
// are converted at `servicePriceUsd` instead: the live price, held within 25%
// of the past week's typical one. Without that limit, anyone could push the
// price down for a moment and book a session for almost nothing.

const { mintAddress: MINT, poolAddress: POOL } = treasuryConfig.mocoin;
const SOL_MINT = "So11111111111111111111111111111111111111112";
const USDC_MINT = "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v";
const SOL_USDC_POOL = "3ucNos4NbumPLZNWztqGHNFFgkHeRMBQAVemeeomsUxv";
const CPMM_PROGRAM = "CPMMoo8L3F4NbTegBCKVNunggL7H1ZpdTHKxQB5qKP1C";
const CLMM_PROGRAM = "CAMMCzo5YL8w4VFF8KVHrK22GGUsp5VTaW7grrKgrWqK";

const FRESH_MS = 10_000;
// How long the last good price is still served when every source fails.
const STALE_MS = 5 * 60_000;
const TIMEOUT_MS = 4_000;

type Account = { owner: string; data: Buffer };

async function readAccounts(addresses: string[]): Promise<{ slot: number; accounts: Account[] }> {
  const response = await fetch(process.env.SOLANA_RPC_URL || "https://api.mainnet-beta.solana.com", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "getMultipleAccounts", params: [addresses, { encoding: "base64", commitment: "confirmed" }] }),
    cache: "no-store",
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  if (!response.ok) throw new Error(`Solana RPC returned ${response.status}`);
  const { result, error } = await response.json();
  if (!result) throw new Error(error?.message || "Solana RPC returned nothing");
  const accounts = result.value.map((account: { owner: string; data: [string, string] } | null, index: number) => {
    if (!account) throw new Error(`Account ${addresses[index]} not found`);
    return { owner: account.owner, data: Buffer.from(account.data[0], "base64") };
  });
  return { slot: result.context.slot, accounts };
}

const ALPHABET = "123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz";
function publicKey(data: Buffer, offset: number) {
  const bytes = data.subarray(offset, offset + 32);
  let value = BigInt(`0x${bytes.toString("hex")}`);
  let text = "";
  while (value > BigInt(0)) {
    text = ALPHABET[Number(value % BigInt(58))] + text;
    value /= BigInt(58);
  }
  for (const byte of Array.from(bytes)) {
    if (byte !== 0) break;
    text = `1${text}`;
  }
  return text;
}
const u64 = (data: Buffer, offset: number) => Number(data.readBigUInt64LE(offset));

// Where things are in a Raydium CPMM pool account.
const CPMM = { vaults: [72, 104], mints: [168, 200], decimals: [331, 332], protocolFees: [341, 349], fundFees: [357, 365], creatorFees: [397, 405] };
// And in a concentrated (CLMM) pool account.
const CLMM = { mints: [73, 105], decimals: [233, 234], sqrtPrice: 253 };

function solPriceUsd({ owner, data }: Account) {
  if (owner !== CLMM_PROGRAM || publicKey(data, CLMM.mints[0]) !== SOL_MINT || publicKey(data, CLMM.mints[1]) !== USDC_MINT) {
    throw new Error("Unexpected SOL/USDC pool");
  }
  const sqrt = (Number(data.readBigUInt64LE(CLMM.sqrtPrice)) / 2 ** 64) + Number(data.readBigUInt64LE(CLMM.sqrtPrice + 8));
  return sqrt * sqrt * 10 ** (data[CLMM.decimals[0]] - data[CLMM.decimals[1]]);
}

// The pool's token accounts never change, so they're looked up once.
let vaults: string[] | null = null;

type PoolPrice = Omit<MoCoinLivePrice, "servicePriceUsd" | "rates">;

async function fromChain(): Promise<PoolPrice> {
  if (!vaults) {
    const pool = (await readAccounts([POOL])).accounts[0];
    if (pool.owner !== CPMM_PROGRAM) throw new Error("The MoCoin pool isn't a Raydium CPMM pool");
    vaults = CPMM.vaults.map((offset) => publicKey(pool.data, offset));
  }
  const { slot, accounts } = await readAccounts([POOL, vaults[0], vaults[1], SOL_USDC_POOL, MINT]);
  const pool = accounts[0].data;
  const mints = CPMM.mints.map((offset) => publicKey(pool, offset));
  const mo = mints.indexOf(MINT);
  const sol = mints.indexOf(SOL_MINT);
  if (mo < 0 || sol < 0) throw new Error("The MoCoin pool isn't MoCoin/SOL");

  // What's tradable: the token account's balance, less fees not yet collected.
  const reserve = (side: number) =>
    (u64(accounts[side + 1].data, 64) - u64(pool, CPMM.protocolFees[side]) - u64(pool, CPMM.fundFees[side]) - u64(pool, CPMM.creatorFees[side])) /
    10 ** pool[CPMM.decimals[side]];
  const moReserve = reserve(mo);
  const solReserve = reserve(sol);
  const solUsd = solPriceUsd(accounts[3]);
  const priceSol = solReserve / moReserve;
  const priceUsd = priceSol * solUsd;
  if (!(priceUsd > 0) || !Number.isFinite(priceUsd)) throw new Error("The pool gave no price");

  // The mint account holds the supply, in the token's smallest unit.
  const supply = u64(accounts[4].data, 36) / 10 ** pool[CPMM.decimals[mo]];

  return { priceUsd, priceSol, solUsd, liquidityUsd: 2 * solReserve * solUsd, moReserve, solReserve, supply, slot, source: "solana", pool: POOL, updatedAt: Date.now() };
}

async function fromDexScreener(): Promise<PoolPrice> {
  const response = await fetch(`https://api.dexscreener.com/latest/dex/pairs/solana/${POOL}`, {
    headers: { Accept: "application/json" },
    cache: "no-store",
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  if (!response.ok) throw new Error(`DexScreener returned ${response.status}`);
  const pair = (await response.json())?.pairs?.[0];
  const priceUsd = Number(pair?.priceUsd);
  const priceSol = Number(pair?.priceNative);
  if (pair?.baseToken?.address !== MINT || !(priceUsd > 0) || !(priceSol > 0)) throw new Error("DexScreener has no MoCoin price");
  return {
    priceUsd,
    priceSol,
    solUsd: priceUsd / priceSol,
    liquidityUsd: pair.liquidity?.usd ?? null,
    moReserve: pair.liquidity?.base ?? null,
    solReserve: pair.liquidity?.quote ?? null,
    supply: pair.fdv ? pair.fdv / priceUsd : null,
    slot: null,
    source: "dexscreener",
    pool: POOL,
    updatedAt: Date.now(),
  };
}

// The middle of the past week's hourly prices, so a short spike or dip doesn't
// count. Shared by every server for half an hour, because GeckoTerminal allows
// few requests.
const SERVICE_BAND = 0.25;

const readTypicalPrice = unstable_cache(
  async () => {
    const params = new URLSearchParams({ aggregate: "1", limit: "168", currency: "usd", token: MINT });
    const response = await fetch(`https://api.geckoterminal.com/api/v2/networks/solana/pools/${POOL}/ohlcv/hour?${params}`, {
      headers: { Accept: "application/json" },
      cache: "no-store",
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    if (!response.ok) throw new Error(`GeckoTerminal returned ${response.status}`);
    const candles: number[][] = (await response.json())?.data?.attributes?.ohlcv_list || [];
    const since = Date.now() / 1000 - 7 * 86_400;
    const closes = candles.filter((candle) => candle[0] >= since && candle[4] > 0).map((candle) => candle[4]).sort((a, b) => a - b);
    if (closes.length < 5) throw new Error("Too few trades this week");
    return closes[Math.floor(closes.length / 2)];
  },
  ["mocoin-typical-price", POOL],
  { revalidate: 30 * 60 },
);

// When the week's prices can't be read, the last ones this server saw, else
// `referencePriceUsd` in treasuryConfig.json: update that when MoCoin's price
// has settled somewhere new. Tried again after a minute.
let typical = treasuryConfig.mocoin.referencePriceUsd;
let retryAt = 0;

async function typicalPrice(): Promise<number> {
  if (Date.now() < retryAt) return typical;
  try {
    typical = await readTypicalPrice();
  } catch (error: any) {
    retryAt = Date.now() + 60_000;
    console.error("MoCoin's typical price is unavailable:", error?.message || error);
  }
  return typical;
}

async function complete(pool: PoolPrice): Promise<MoCoinLivePrice> {
  const [usual, rates] = await Promise.all([typicalPrice(), getRates()]);
  const servicePriceUsd = Math.min(usual * (1 + SERVICE_BAND), Math.max(usual * (1 - SERVICE_BAND), pool.priceUsd));
  return { ...pool, servicePriceUsd, rates };
}

let last: MoCoinLivePrice | null = null;
let pending: Promise<MoCoinLivePrice> | null = null;

// At most one read every ten seconds per server, however many people ask.
export async function getMoCoinPrice(): Promise<MoCoinLivePrice> {
  if (last && Date.now() - last.updatedAt < FRESH_MS) return last;
  pending ??= fromChain()
    .catch((error) => {
      console.error("MoCoin pool read failed, using DexScreener:", error?.message || error);
      return fromDexScreener();
    })
    .then(complete)
    .then((price) => (last = price))
    .catch((error) => {
      if (last && Date.now() - last.updatedAt < STALE_MS) return { ...last, stale: true };
      throw error;
    })
    .finally(() => {
      pending = null;
    });
  return pending;
}
