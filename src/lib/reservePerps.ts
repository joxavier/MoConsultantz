import treasuryConfig from "@/data/treasuryConfig.json";

// The reserve's perpetual futures, read live from Hyperliquid's public info
// API (Phantom's perps run on Hyperliquid). Accounts are listed under
// perpAccounts in treasuryConfig.json. Positions are read on every perp
// market: Hyperliquid's own and the builder-deployed ones (xyz:OPENAI etc.),
// which the default query leaves out.

const INFO_URL = "https://api.hyperliquid.xyz/info";
const CACHE_MS = 10_000;
const DEX_CACHE_MS = 60 * 60_000;
const RECENT_FILLS = 25;

export type PerpAccountConfig = { address: string; label: string; venue: "hyperliquid" };

export type PerpPosition = {
  market: string; // e.g. "BTC" or "xyz:OPENAI"
  dex: string; // "" for Hyperliquid's own market
  side: "long" | "short";
  size: number;
  entryPrice: number;
  markPrice: number;
  value: number;
  unrealizedPnl: number;
  returnOnEquity: number;
  leverage: number;
  marginMode: "cross" | "isolated";
  liquidationPrice: number | null;
  marginUsed: number;
  funding: number; // funding paid since open (positive = paid)
};

export type PerpFill = {
  time: number;
  market: string;
  direction: string; // "Open Long", "Close Short", …
  price: number;
  size: number;
  closedPnl: number;
  fee: number;
  liquidation: boolean;
};

export type PerpAccount = {
  address: string;
  label: string;
  url: string;
  accountValue: number; // margin in positions + free USDC
  usdc: number;
  marginUsed: number;
  notional: number;
  unrealizedPnl: number;
  positions: PerpPosition[];
  recentFills: PerpFill[];
  realizedPnl: number; // over the fills Hyperliquid returns (its latest 2,000)
  fees: number;
};

export type PerpsResponse = { accounts: PerpAccount[]; updatedAt: number; error?: string };

export const perpAccounts = (): PerpAccountConfig[] =>
  ((treasuryConfig as any).perpAccounts ?? []).filter((a: any) => /^0x[0-9a-fA-F]{40}$/.test(a?.address));

async function info<T>(body: Record<string, unknown>): Promise<T> {
  const response = await fetch(INFO_URL, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
    cache: "no-store",
    signal: AbortSignal.timeout(8000),
  });
  if (!response.ok) throw new Error(`Hyperliquid ${response.status}`);
  return response.json() as Promise<T>;
}

const num = (value: unknown) => {
  const n = Number(value);
  return Number.isFinite(n) ? n : 0;
};

let dexCache: { dexes: string[]; expires: number } | null = null;

// "" (Hyperliquid's own perps) plus every builder-deployed perp market.
async function perpDexes() {
  if (dexCache && dexCache.expires > Date.now()) return dexCache.dexes;
  try {
    const list = await info<({ name: string } | null)[]>({ type: "perpDexs" });
    const dexes = ["", ...list.flatMap((d) => (d?.name ? [d.name] : []))];
    dexCache = { dexes, expires: Date.now() + DEX_CACHE_MS };
    return dexes;
  } catch {
    return dexCache?.dexes ?? [""];
  }
}

async function readAccount(config: PerpAccountConfig, dexes: string[]): Promise<PerpAccount> {
  const user = config.address;
  const [states, spot, fills] = await Promise.all([
    Promise.all(dexes.map((dex) => info<any>({ type: "clearinghouseState", user, ...(dex ? { dex } : {}) }).then((state) => ({ dex, state })).catch(() => null))),
    info<any>({ type: "spotClearinghouseState", user }).catch(() => null),
    info<any[]>({ type: "userFills", user }).catch(() => [] as any[]),
  ]);

  // No market answered: Hyperliquid is down, not an empty account.
  if (states.every((entry) => !entry)) throw new Error("Hyperliquid didn't respond.");

  const positions: PerpPosition[] = [];
  let marginUsed = 0;
  let notional = 0;
  let perpAccountValue = 0;
  for (const entry of states) {
    if (!entry?.state) continue;
    perpAccountValue += num(entry.state.marginSummary?.accountValue);
    for (const { position: p } of entry.state.assetPositions ?? []) {
      const size = num(p.szi);
      if (!size) continue;
      const value = num(p.positionValue);
      positions.push({
        market: p.coin,
        dex: entry.dex,
        side: size > 0 ? "long" : "short",
        size: Math.abs(size),
        entryPrice: num(p.entryPx),
        markPrice: value / Math.abs(size),
        value,
        unrealizedPnl: num(p.unrealizedPnl),
        returnOnEquity: num(p.returnOnEquity),
        leverage: num(p.leverage?.value),
        marginMode: p.leverage?.type === "isolated" ? "isolated" : "cross",
        liquidationPrice: p.liquidationPx ? num(p.liquidationPx) : null,
        marginUsed: num(p.marginUsed),
        funding: num(p.cumFunding?.sinceOpen),
      });
      marginUsed += num(p.marginUsed);
      notional += value;
    }
  }
  positions.sort((a, b) => b.value - a.value);

  // Equity = each perp market's account value (margin plus unrealized P&L)
  // plus USDC not held as margin (unified accounts keep it on the spot side).
  const usdcBalance = (spot?.balances ?? []).find((b: any) => b.coin === "USDC");
  const usdc = usdcBalance ? num(usdcBalance.total) : 0;
  const usdcFree = usdcBalance ? Math.max(usdc - num(usdcBalance.hold), 0) : 0;

  const list = Array.isArray(fills) ? fills : [];
  return {
    address: user,
    label: config.label,
    url: `https://app.hyperliquid.xyz/explorer/address/${user}`,
    accountValue: perpAccountValue + usdcFree,
    usdc,
    marginUsed,
    notional,
    unrealizedPnl: positions.reduce((sum, p) => sum + p.unrealizedPnl, 0),
    positions,
    recentFills: list.slice(0, RECENT_FILLS).map((f) => ({
      time: num(f.time),
      market: f.coin,
      direction: f.dir,
      price: num(f.px),
      size: num(f.sz),
      closedPnl: num(f.closedPnl),
      fee: num(f.fee),
      liquidation: !!f.liquidation,
    })),
    realizedPnl: list.reduce((sum, f) => sum + num(f.closedPnl), 0),
    fees: list.reduce((sum, f) => sum + num(f.fee), 0),
  };
}

let cache: { data: PerpsResponse; expires: number } | null = null;

export async function getReservePerps(): Promise<PerpsResponse> {
  if (cache && cache.expires > Date.now()) return cache.data;
  try {
    const dexes = await perpDexes();
    const accounts = await Promise.all(perpAccounts().map((account) => readAccount(account, dexes)));
    const data = { accounts, updatedAt: Date.now() };
    cache = { data, expires: Date.now() + CACHE_MS };
    return data;
  } catch (error: any) {
    if (cache) return { ...cache.data, error: "Showing the last positions received." };
    return { accounts: [], updatedAt: Date.now(), error: error?.message || "Hyperliquid is unavailable." };
  }
}
