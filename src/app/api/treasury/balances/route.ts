import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { isTreasuryManagerSession } from "@/lib/treasury/access";
import { getAllTokenBalances, getSolBalance, getTokenSupply, getTreasuryWalletAddress } from "@/lib/treasury/solana";
import { getPoolReserves } from "@/lib/treasury/raydium";
import { discoverPools } from "@/lib/treasury/pools";
import { auditPools } from "@/lib/treasury/onchainAudit";
import type { DiscoveredPool, PreSeedPosition, TreasuryLpPosition, TreasuryResponse } from "@/lib/treasury/types";
import treasuryConfig from "@/data/treasuryConfig.json";

// Depends on who's asking, so never prerendered.
export const dynamic = "force-dynamic";

// Public Solana RPCs rate-limit hard, and this data doesn't change fast
// enough to justify fetching it on every page load — cache briefly in
// module memory. Resets on redeploy/restart, which is fine for this use.
const CACHE_TTL_MS = 45_000;
let cached: { data: TreasuryData; expiresAt: number } | null = null;

type FieldResult<T> = { value: T; error?: string };

type TreasuryData = {
  pools: FieldResult<DiscoveredPool[]>;
  preSeed: { valueUsd: number; positions: PreSeedPosition[] };
  wallet:
    | { configured: false; error: string }
    | {
        configured: true;
        walletAddress: string;
        sol: FieldResult<number>;
        moCoin: FieldResult<number>;
        moCoinPriceUsd: number;
        lpPositions: TreasuryLpPosition[];
        lpError?: string;
      };
};

async function safeFetch<T>(fn: () => Promise<T>, fallback: T): Promise<FieldResult<T>> {
  try {
    return { value: await fn() };
  } catch (error: any) {
    console.error("Treasury balances fetch error:", error.message);
    return { value: fallback, error: error.message };
  }
}

async function getLpPositions(pools: DiscoveredPool[], tokenBalances: Record<string, number>) {
  const held = pools.filter((pool) => pool.lpMint && (tokenBalances[pool.lpMint] || 0) > 0);

  return Promise.all(
    held.map(async (pool): Promise<TreasuryLpPosition> => {
      const lpTokenBalance = tokenBalances[pool.lpMint as string];
      const supply = await getTokenSupply(pool.lpMint as string);
      const poolShare = supply > 0 ? lpTokenBalance / supply : 0;
      return {
        pairAddress: pool.pairAddress,
        label: pool.label,
        lpTokenBalance,
        poolShare,
        valueUsd: poolShare * pool.liquidityUsd,
      };
    })
  );
}

const PRE_SEED = new Set<string>(treasuryConfig.preSeedPools.pools);
const KNOWN_SYMBOLS: Record<string, string> = { ...treasuryConfig.preSeedPools.symbols, [treasuryConfig.mocoin.mintAddress]: "Mo", So11111111111111111111111111111111111111112: "SOL" };

// MoCoin's USD price: DexScreener's quote for its deepest pool with MoCoin as
// the base token (the same source as the page's MoCoin price), else the
// configured pool's reserves. GeckoTerminal is left out on purpose: it prices
// thin MoCoin pools wildly (a few dollars of liquidity quoted as millions).
function moCoinPrice(pools: DiscoveredPool[], fallback: number) {
  const moCoinMint = treasuryConfig.mocoin.mintAddress;
  const quoted = pools
    .filter((pool) => pool.source === "dexscreener" && pool.baseToken.address === moCoinMint && pool.priceUsd > 0)
    .sort((a, b) => b.liquidityUsd - a.liquidityUsd)[0];
  return quoted?.priceUsd || fallback;
}

const STABLES = new Set(["EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v", "Es9vMFrzaCERmJfrF4H2FYD4KCoNkY11McCe8BenwNYB"]);

// Adds the live on-chain audit to every pool. Pools no market feed knows get
// their tokens and liquidity from the chain itself (MoCoin side × 2).
function withAudits(pools: DiscoveredPool[], audits: Record<string, DiscoveredPool["audit"]>, moPriceUsd: number) {
  const moCoinMint = treasuryConfig.mocoin.mintAddress;
  const symbols: Record<string, string> = { ...KNOWN_SYMBOLS };
  pools.forEach((pool) => [pool.baseToken, pool.quoteToken].forEach((token) => token.address && token.symbol !== "?" && (symbols[token.address] = token.symbol)));
  return pools.map((pool) => {
    const audit = audits[pool.pairAddress];
    const next: DiscoveredPool = { ...pool, audit, preSeed: PRE_SEED.has(pool.pairAddress) || undefined };
    if (audit?.status === "verified" && audit.mints && audit.reserves) {
      const symbol = (mint: string) => symbols[mint] || `${mint.slice(0, 4)}…`;
      if (pool.source === "none") {
        next.baseToken = { address: audit.mints[0], symbol: symbol(audit.mints[0]) };
        next.quoteToken = { address: audit.mints[1], symbol: symbol(audit.mints[1]) };
        next.label = `${next.baseToken.symbol}/${next.quoteToken.symbol}`;
        next.dexId = "raydium";
        next.url = `https://solscan.io/account/${pool.pairAddress}`;
        next.source = "onchain";
      }
      // Liquidity of MoCoin pools from what the chain holds: a CPMM pool's two
      // sides are worth the same, so it's twice the MoCoin side; a CLMM pool
      // against a stablecoin is the MoCoin side plus the stablecoin.
      const moSide = audit.mints.indexOf(moCoinMint);
      if (moSide >= 0 && moPriceUsd > 0) {
        const moValue = audit.reserves[moSide] * moPriceUsd;
        if (audit.program === "Raydium CPMM") next.liquidityUsd = moValue * 2;
        else if (STABLES.has(audit.mints[1 - moSide])) next.liquidityUsd = moValue + audit.reserves[1 - moSide];
      }
      if (!pool.lpMint && audit.lpMint) next.lpMint = audit.lpMint;
    }
    return next;
  });
}

// The pre-seed portfolio: the token paired with MoCoin in each pre-seed pool,
// priced by that pool's own on-chain ratio × MoCoin's price. Counted at the
// treasury's LP share once the treasury wallet is set, otherwise the whole pool.
function preSeedPositions(pools: DiscoveredPool[], moPriceUsd: number, tokenBalances: Record<string, number> | null) {
  const moCoinMint = treasuryConfig.mocoin.mintAddress;
  const positions: PreSeedPosition[] = [];
  for (const pool of pools) {
    const audit = pool.audit;
    if (!pool.preSeed || audit?.status !== "verified" || !audit.mints || !audit.reserves) continue;
    const moSide = audit.mints.indexOf(moCoinMint);
    if (moSide < 0) continue;
    const side = 1 - moSide;
    const reserve = audit.reserves[side];
    const priceUsd = reserve > 0 ? (audit.reserves[moSide] / reserve) * moPriceUsd : 0;
    const lpShare = tokenBalances && audit.lpMint && audit.lpSupply ? (tokenBalances[audit.lpMint] || 0) / audit.lpSupply : null;
    const share = lpShare == null ? 1 : Math.min(1, lpShare);
    const amount = reserve * share;
    const mint = audit.mints[side];
    positions.push({
      pairAddress: pool.pairAddress,
      symbol: mint === pool.baseToken.address ? pool.baseToken.symbol : pool.quoteToken.symbol,
      mint,
      amount,
      priceUsd,
      valueUsd: amount * priceUsd,
      share,
      shareSource: lpShare == null ? "pool" : "lp",
    });
  }
  return { valueUsd: positions.reduce((sum, position) => sum + position.valueUsd, 0), positions };
}

async function loadTreasuryData(): Promise<TreasuryData> {
  const walletAddress = getTreasuryWalletAddress();
  const { mintAddress: moCoinMint, poolAddress } = treasuryConfig.mocoin;

  const [discovered, reserves] = await Promise.all([
    safeFetch(discoverPools, [] as DiscoveredPool[]),
    safeFetch(() => getPoolReserves(poolAddress), { solReserve: 0, moCoinReserve: 0, poolValueUsd: 0, moCoinPriceUsd: 0 }),
  ]);
  const audits = await safeFetch(() => auditPools(discovered.value.map((pool) => pool.pairAddress)), {} as Record<string, DiscoveredPool["audit"]>);
  const moPriceUsd = moCoinPrice(discovered.value, reserves.value.moCoinPriceUsd);
  const pools: FieldResult<DiscoveredPool[]> = { value: withAudits(discovered.value, audits.value, moPriceUsd), error: discovered.error };

  if (!walletAddress) {
    return { pools, preSeed: preSeedPositions(pools.value, moPriceUsd, null), wallet: { configured: false, error: "TREASURY_WALLET_ADDRESS is not set" } };
  }

  const [sol, tokenBalances] = await Promise.all([
    safeFetch(() => getSolBalance(walletAddress), 0),
    safeFetch(() => getAllTokenBalances(walletAddress), {} as Record<string, number>),
  ]);

  const lp = await safeFetch(() => getLpPositions(pools.value, tokenBalances.value), [] as TreasuryLpPosition[]);

  return {
    pools,
    preSeed: preSeedPositions(pools.value, moPriceUsd, tokenBalances.error ? null : tokenBalances.value),
    wallet: {
      configured: true,
      walletAddress,
      sol,
      moCoin: { value: tokenBalances.value[moCoinMint] || 0, error: tokenBalances.error },
      moCoinPriceUsd: moPriceUsd,
      lpPositions: lp.value,
      lpError: lp.error || tokenBalances.error || pools.error,
    },
  };
}

async function getTreasuryData() {
  if (cached && cached.expiresAt > Date.now()) {
    return cached.data;
  }

  const data = await loadTreasuryData();
  cached = { data, expiresAt: Date.now() + CACHE_TTL_MS };
  return data;
}

export async function GET() {
  // Most of this is public: if sign-in itself is broken, show it as to anyone
  // signed out instead of failing.
  const session = await getServerSession(authOptions).catch((error) => {
    console.error("Treasury balances: sign-in unavailable:", error?.message || error);
    return null;
  });
  const isManager = isTreasuryManagerSession(session);

  const { pools, preSeed, wallet } = await getTreasuryData();

  // Pool addresses, liquidity, prices and the on-chain audit are public
  // on-chain data, so the scan results are shown to everyone.
  const base = { pools: pools.value, poolsError: pools.error, preSeed };

  if (!wallet.configured) {
    return NextResponse.json<TreasuryResponse>({ ...base, configured: false, error: wallet.error });
  }

  const moCoinValueUsd = wallet.moCoin.value * wallet.moCoinPriceUsd;
  const lpValueUsd = wallet.lpPositions.reduce((sum, position) => sum + position.valueUsd, 0);

  // SOL's own USD value isn't computed here — the page already fetches a
  // SOL/USD price from /api/market-data for display, so the gated `sol`
  // balance below is priced there rather than duplicating that fetch.
  const publicShape: TreasuryResponse = {
    ...base,
    configured: true,
    totals: {
      moCoinValueUsd,
      lpValueUsd,
    },
  };

  if (!isManager) {
    return NextResponse.json(publicShape);
  }

  return NextResponse.json<TreasuryResponse>({
    ...publicShape,
    walletAddress: wallet.walletAddress,
    sol: { balance: wallet.sol.value, error: wallet.sol.error },
    moCoin: { balance: wallet.moCoin.value, priceUsd: wallet.moCoinPriceUsd, error: wallet.moCoin.error },
    lpPositions: wallet.lpPositions,
  });
}
