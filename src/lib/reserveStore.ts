import { chInsert, chQuery, chTime } from "@/lib/clickhouse";
import { HOLDINGS_HEADERS, holdingRow, parseHoldingRows } from "@/lib/reserveHoldings";
import type { AssetConfig } from "@/lib/treasury/types";

// The Strategic Reserve in ClickHouse, used once CLICKHOUSE_URL is set:
// reserve_holdings (one asset per row), reserve_settings ("Holdings as of")
// and reserve_pools (pools always tracked). Edited through
// /api/platform/admin/reserve; POST /api/platform/admin/import copies the
// Sheet's Reserve Holdings, Reserve Settings and MoCoin Pools tabs across.

export const AS_OF_KEY = "holdings_as_of";
export const isIsoDate = (value: string) => /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(Date.parse(value));
export const isSolanaAddress = (value: string) => /^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(value);

// An asset as the Sheet would read it: same defaults, same checks. Returns
// null when it isn't valid (no symbol, or an unknown kind).
export function normalizeAsset(input: Partial<AssetConfig>): AssetConfig | null {
  const asset = { symbol: "", name: "", category: "", kind: "", targetAllocation: 0, quantity: null, ...input } as AssetConfig;
  const [parsed] = parseHoldingRows([HOLDINGS_HEADERS, holdingRow(asset).map(String)]);
  return parsed ?? null;
}

// ---------- reading ----------

export async function chHoldings(): Promise<AssetConfig[]> {
  const rows = await chQuery<{ asset: string }>("SELECT asset FROM reserve_holdings FINAL WHERE deleted = 0 ORDER BY position, symbol");
  return rows.flatMap((row) => {
    try {
      const asset = normalizeAsset(JSON.parse(row.asset));
      return asset ? [asset] : [];
    } catch {
      return [];
    }
  });
}

export async function chSetting(key: string) {
  const rows = await chQuery<{ value: string }>("SELECT value FROM reserve_settings FINAL WHERE key = {key:String} LIMIT 1", { key });
  return rows[0]?.value ?? "";
}

export async function chPools(): Promise<{ address: string; note: string }[]> {
  return chQuery("SELECT address, note FROM reserve_pools FINAL WHERE deleted = 0 ORDER BY address");
}

// ---------- editing ----------

// Adds or replaces an asset (by symbol). A new one goes last unless given a
// position; a replaced one keeps its place.
export async function saveAsset(asset: AssetConfig, position?: number) {
  const existing = await chQuery<{ position: number }>("SELECT position FROM reserve_holdings FINAL WHERE symbol = {symbol:String} AND deleted = 0 LIMIT 1", { symbol: asset.symbol });
  let place = position;
  if (place === undefined) {
    if (existing[0]) place = Number(existing[0].position);
    else {
      const [last] = await chQuery<{ next: number }>("SELECT toUInt32(ifNull(max(position), 0) + 1) AS next FROM reserve_holdings FINAL WHERE deleted = 0");
      place = Number(last?.next ?? 1);
    }
  }
  await chInsert("reserve_holdings", [{ symbol: asset.symbol, position: place, asset: JSON.stringify(asset), deleted: 0, updated_at: chTime() }]);
}

export async function removeAsset(symbol: string) {
  const rows = await chQuery<any>("SELECT * FROM reserve_holdings FINAL WHERE symbol = {symbol:String} AND deleted = 0 LIMIT 1", { symbol });
  if (!rows[0]) return false;
  await chInsert("reserve_holdings", [{ ...rows[0], deleted: 1, updated_at: chTime() }]);
  return true;
}

export async function saveSetting(key: string, value: string) {
  await chInsert("reserve_settings", [{ key, value, updated_at: chTime() }]);
}

export async function savePool(address: string, note: string) {
  await chInsert("reserve_pools", [{ address, note, deleted: 0, updated_at: chTime() }]);
}

export async function removePool(address: string) {
  const rows = await chQuery<any>("SELECT * FROM reserve_pools FINAL WHERE address = {address:String} AND deleted = 0 LIMIT 1", { address });
  if (!rows[0]) return false;
  await chInsert("reserve_pools", [{ ...rows[0], deleted: 1, updated_at: chTime() }]);
  return true;
}

// ---------- import ----------

// Copies holdings, the as-of date and pools in. Assets and pools already in
// ClickHouse (removed ones included) are left alone, and the date is only set
// when there isn't one, so running it again changes nothing.
export async function importReserve(source: { assets: AssetConfig[]; holdingsAsOf: string; pools: { address: string; note: string }[] }) {
  const report = { holdings: { added: 0, skipped: 0 }, pools: { added: 0, skipped: 0 }, holdingsAsOf: "kept" as "set" | "kept" };
  const haveAssets = new Set((await chQuery<{ symbol: string }>("SELECT DISTINCT symbol FROM reserve_holdings")).map((row) => row.symbol));
  for (let i = 0; i < source.assets.length; i++) {
    const asset = source.assets[i];
    if (haveAssets.has(asset.symbol)) {
      report.holdings.skipped++;
      continue;
    }
    await saveAsset(asset, i + 1);
    haveAssets.add(asset.symbol);
    report.holdings.added++;
  }
  if (isIsoDate(source.holdingsAsOf) && !(await chSetting(AS_OF_KEY))) {
    await saveSetting(AS_OF_KEY, source.holdingsAsOf);
    report.holdingsAsOf = "set";
  }
  const havePools = new Set((await chQuery<{ address: string }>("SELECT DISTINCT address FROM reserve_pools")).map((row) => row.address));
  for (const pool of source.pools) {
    if (!isSolanaAddress(pool.address) || havePools.has(pool.address)) {
      report.pools.skipped++;
      continue;
    }
    await savePool(pool.address, pool.note);
    havePools.add(pool.address);
    report.pools.added++;
  }
  return report;
}
