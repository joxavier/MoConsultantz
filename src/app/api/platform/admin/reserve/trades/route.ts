import { NextResponse } from "next/server";
import { adminBody, adminGuard, adminJson, adminText } from "@/lib/platform/adminRoute";
import { listTrades, normalizeTrade, removeTrade, saveTrades, syncHyperliquidFills, tradesFromCsv, tradesToCsv } from "@/lib/reserveTrades";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

// The reserve's trade ledger: every buy, sell, deposit and withdrawal. Admin key.
//   GET                → all trades (?format=csv to download; ?upTo=YYYY-MM-DD)
//   POST {"trade":{…}} → adds or replaces one trade
//   POST {"csv":"…"}   → imports a statement (columns: see CSV_COLUMNS)
//   POST {"sync":"hyperliquid"} → stores every Hyperliquid fill
//   DELETE {"id"}      → removes a trade (kept as a deleted row)
export async function GET(req: Request) {
  const denied = adminGuard(req, "the trade ledger");
  if (denied) return denied;
  const params = new URL(req.url).searchParams;
  const upTo = params.get("upTo") || undefined;
  if (upTo && !/^\d{4}-\d{2}-\d{2}$/.test(upTo)) return adminJson({ error: "upTo must look like 2026-12-31." }, 400);
  const trades = await listTrades(upTo);
  if (params.get("format") === "csv") {
    return new NextResponse(tradesToCsv(trades), {
      headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="reserve-trades${upTo ? `-to-${upTo}` : ""}.csv"`, "Cache-Control": "no-store" },
    });
  }
  return adminJson({ trades });
}

export async function POST(req: Request) {
  const denied = adminGuard(req, "the trade ledger");
  if (denied) return denied;
  const input = await adminBody(req);

  if (input.sync === "hyperliquid") {
    try {
      return adminJson({ ok: true, synced: await syncHyperliquidFills() });
    } catch (error) {
      return adminJson({ error: `Hyperliquid sync failed: ${error instanceof Error ? error.message : error}` }, 502);
    }
  }
  if (typeof input.csv === "string") {
    if (input.csv.length > 5_000_000) return adminJson({ error: "That file is too big (5 MB max)." }, 400);
    const { trades, errors } = tradesFromCsv(input.csv);
    if (errors.length && input.partial !== true) return adminJson({ error: "Some lines couldn't be read; nothing was imported.", errors: errors.slice(0, 50), valid: trades.length }, 400);
    await saveTrades(trades);
    return adminJson({ ok: true, imported: trades.length, skipped: errors.slice(0, 50) });
  }
  if (input.trade && typeof input.trade === "object" && !Array.isArray(input.trade)) {
    const { trade, error } = normalizeTrade(input.trade as Record<string, unknown>);
    if (!trade) return adminJson({ error }, 400);
    await saveTrades([trade]);
    return adminJson({ ok: true, trade });
  }
  return adminJson({ error: "Send trade, csv or sync." }, 400);
}

export async function DELETE(req: Request) {
  const denied = adminGuard(req, "the trade ledger");
  if (denied) return denied;
  const id = adminText((await adminBody(req)).id, 200);
  return id && (await removeTrade(id)) ? adminJson({ ok: true }) : adminJson({ error: "No such trade." }, 404);
}
