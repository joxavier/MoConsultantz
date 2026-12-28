export type BaseCurrency = 'USD' | 'CAD';
export type TimePeriod = '1h' | '4h' | '1d' | '7d' | '1m';
export type ChangeKey = 'change1h' | 'change4h' | 'change1d' | 'change7d' | 'change1m';

// How an asset's value is worked out:
// - market:  quantity × live Yahoo price
// - cash:    quantity in its own currency, converted at the live USD/CAD rate
// - manual:  a dated valuation entered by hand (e.g. the pre-seed portfolio)
// - onchain: read from the treasury wallet via /api/treasury/balances
export type AssetKind = 'market' | 'cash' | 'manual' | 'onchain';

export type PricePoint = { t: number; c: number };
// Price points for each chart period (see HISTORY_WINDOWS in /api/market-data).
export type PriceHistory = Partial<Record<TimePeriod, PricePoint[]>>;

export type AssetConfig = {
  symbol: string;
  name: string;
  category: string;
  kind: AssetKind;
  targetAllocation: number;
  quantity?: number | null;
  currency?: BaseCurrency;
  holdingLabel?: string;
  // Only for kind "manual": value in `currency`, or null while not yet valued.
  manualValue?: number | null;
  // Only for kind "market", as an alternative to `quantity`: a position
  // recorded as money spent on a date. The share count is worked out from
  // that day's close. An explicit `quantity` takes precedence.
  purchase?: { amount: number; currency: BaseCurrency; date: string };
  // Extra words that link Vibes articles to this asset (see assetNews.ts).
  newsKeywords?: string[];
};

export type Asset = AssetConfig & {
  currentAllocation: number;
  price: number;
  value: number;
  // False for assets with a target but nothing actually held yet, so they
  // read as "not yet held" instead of a misleading $0 position.
  isHeld: boolean;
  hasPriceError?: boolean;
  history?: PriceHistory;
  // What was paid, in the display currency (for `purchase` positions).
  bookValue?: number;
  // For cash held in the other currency: the pair its change is measured
  // against, e.g. "USD/CAD" when viewing in CAD.
  fxPair?: string;
  change1h: number;
  change4h: number;
  change1d: number;
  change7d: number;
  change1m: number;
  // True once this asset's quantity/value comes from a live on-chain read
  // (currently MoCoin and the LP positions) rather than a manually maintained
  // number.
  isLive?: boolean;
  // True only for the two sides of the treasury a swap route (Jupiter) can
  // actually move — SOL and MoCoin. Everything else (equities on Wealthsimple,
  // BTC/ADA/FIL, cash, the LP position itself) can only ever produce a manual
  // instruction, never an automated trade.
  isOnChainExecutable?: boolean;
};

export type DiscoveredPool = {
  pairAddress: string;
  dexId: string;
  url: string;
  label: string;
  baseToken: { address: string; symbol: string };
  quoteToken: { address: string; symbol: string };
  liquidityUsd: number;
  priceUsd: number;
  // 0 = pool contains MoCoin; 1 = pool for a token MoCoin is paired with.
  hop: 0 | 1;
  // Raydium standard-AMM LP mint, when known — needed to value the
  // treasury's share of the pool.
  lpMint: string | null;
  // On the always-tracked list ("MoCoin Pools" sheet tab).
  tracked?: boolean;
  // Where the pool's data came from; "none" for a tracked pool that neither
  // DexScreener nor GeckoTerminal knows (yet).
  source?: "dexscreener" | "geckoterminal" | "none" | "onchain";
  // Live on-chain audit of the pool's own account and vaults.
  audit?: PoolAudit;
  // In the pre-seed portfolio (treasuryConfig.preSeedPools).
  preSeed?: boolean;
};

export type PoolAudit = {
  // verified: pool account and both vaults read and decoded on-chain.
  status: "verified" | "unsupported" | "missing";
  program: string | null;
  slot: number | null;
  mints?: [string, string];
  vaults?: [string, string];
  // Token amounts in each vault (CPMM: net of protocol and fund fees).
  reserves?: [number, number];
  lpMint?: string | null;
  lpSupply?: number | null;
};

// A pre-seed holding: the paired token held through a MoCoin pool.
export type PreSeedPosition = {
  pairAddress: string;
  symbol: string;
  mint: string;
  amount: number;
  priceUsd: number;
  valueUsd: number;
  // Share of the pool the value is counted at: the treasury's LP share when
  // the treasury wallet is set, otherwise the whole pool.
  share: number;
  shareSource: "lp" | "pool";
};

export type TreasuryLpPosition = {
  pairAddress: string;
  label: string;
  lpTokenBalance: number;
  poolShare: number;
  valueUsd: number;
};

// Shape returned by GET /api/treasury/balances. The manager-only fields are
// absent for everyone else.
export type TreasuryResponse = {
  configured: boolean;
  error?: string;
  pools: DiscoveredPool[];
  poolsError?: string;
  totals?: {
    moCoinValueUsd: number;
    lpValueUsd: number;
  };
  // Pre-seed portfolio valued live from the pools in treasuryConfig.preSeedPools.
  preSeed?: { valueUsd: number; positions: PreSeedPosition[] };
  walletAddress?: string;
  sol?: { balance: number; error?: string };
  moCoin?: { balance: number; priceUsd: number; error?: string };
  lpPositions?: TreasuryLpPosition[];
};
