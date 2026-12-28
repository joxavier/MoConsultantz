import { adminBody, adminGuard, adminJson, adminText } from "@/lib/platform/adminRoute";
import { forgetReserveCache, getReserveHoldings } from "@/lib/reserveHoldings";
import { AS_OF_KEY, chHoldings, chPools, chSetting, importReserve, isIsoDate, normalizeAsset, removeAsset, saveAsset, saveSetting } from "@/lib/reserveStore";
import type { AssetConfig } from "@/lib/treasury/types";

export const dynamic = "force-dynamic";

// The Strategic Reserve's holdings, once they live in ClickHouse. All calls
// need the admin key.
//   GET    → holdings, "holdings as of" and tracked pools as stored
//   POST   {"asset":{…}} → adds or replaces an asset by symbol (fields as in
//          src/data/reserveHoldings.json; optional "position" to reorder)
//   POST   {"holdingsAsOf":"YYYY-MM-DD"} → sets the "Holdings as of" date
//   DELETE {"symbol"} → removes an asset
export async function GET(req: Request) {
  const denied = adminGuard(req, "the reserve");
  if (denied) return denied;
  const [assets, holdingsAsOf, pools] = await Promise.all([chHoldings(), chSetting(AS_OF_KEY), chPools()]);
  return adminJson({ assets, holdingsAsOf, pools, served: (await getReserveHoldings()).source });
}

export async function POST(req: Request) {
  const denied = adminGuard(req, "the reserve");
  if (denied) return denied;
  const input = await adminBody(req);
  const result: Record<string, unknown> = { ok: true };

  // Nothing imported yet: start from what the page shows now (the file), so
  // a first edit changes one asset instead of replacing the whole reserve.
  if ("asset" in input && !(await chHoldings()).length) {
    const shown = await getReserveHoldings();
    await importReserve({ assets: shown.assets, holdingsAsOf: shown.holdingsAsOf, pools: [] });
    result.seeded = shown.assets.length;
  }

  if ("holdingsAsOf" in input) {
    const date = adminText(input.holdingsAsOf, 10);
    if (!isIsoDate(date)) return adminJson({ error: "holdingsAsOf must be a date like 2027-01-31." }, 400);
    await saveSetting(AS_OF_KEY, date);
    result.holdingsAsOf = date;
  }

  if ("asset" in input) {
    const raw = input.asset;
    if (!raw || typeof raw !== "object" || Array.isArray(raw)) return adminJson({ error: "asset must be an object." }, 400);
    const asset = normalizeAsset(raw as Partial<AssetConfig>);
    if (!asset) return adminJson({ error: "asset needs a symbol and a kind of market, cash, manual or onchain." }, 400);
    const position = input.position === undefined ? undefined : Number(input.position);
    if (position !== undefined && !(Number.isInteger(position) && position >= 0 && position < 100_000)) return adminJson({ error: "position must be a whole number." }, 400);
    await saveAsset(asset, position);
    result.asset = asset;
  }

  if (!("asset" in input) && !("holdingsAsOf" in input)) return adminJson({ error: "Send asset or holdingsAsOf." }, 400);
  forgetReserveCache();
  return adminJson(result);
}

export async function DELETE(req: Request) {
  const denied = adminGuard(req, "the reserve");
  if (denied) return denied;
  const symbol = adminText((await adminBody(req)).symbol, 40);
  const removed = symbol ? await removeAsset(symbol) : false;
  forgetReserveCache();
  return removed ? adminJson({ ok: true }) : adminJson({ error: "No such asset." }, 404);
}
