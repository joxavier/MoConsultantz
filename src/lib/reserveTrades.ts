import { createHash } from "crypto";
import { chInsert, chQuery, chTime } from "@/lib/clickhouse";
import { getReserveHoldings } from "@/lib/reserveHoldings";
import { perpAccounts } from "@/lib/reservePerps";
import type { AssetConfig, TreasuryResponse } from "@/lib/treasury/types";

// The reserve's trade ledger: a digital copy of every buy and sell (plus
// deposits and withdrawals), each with its broker/exchange reference and a
// link to the evidence (statement, confirmation or on-chain transaction).
// The audit below reconciles the holdings against it as of a date, e.g. the
// Dec 31 year end, and can be saved as a permanent record.
export const SIDES = ["buy", "sell", "deposit", "withdraw"] as const;
export type Side = (typeof SIDES)[number];

export type Trade = {
  id: string;
  date: string; // YYYY-MM-DD
  symbol: string;
  side: Side;
  quantity: number;
  price: number; // per unit, in `currency`; 0 for deposits/withdrawals
  currency: string;
  fees: number;
  venue: string;
  reference: string; // order id, confirmation number or transaction hash
  evidenceUrl: string;
  note: string;
  source: "manual" | "csv" | "hyperliquid";
};

const isDate = (value: string) => /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(Date.parse(value));
const text = (value: unknown, max = 200) => (typeof value === "string" || typeof value === "number" ? String(value).trim().slice(0, max) : "");
const number = (value: unknown) => {
  const parsed = typeof value === "number" ? value : Number(String(value ?? "").replace(/[$,\s]/g, ""));
  return Number.isFinite(parsed) ? parsed : NaN;
};
const SIDE_WORDS: Record<string, Side> = { buy: "buy", bought: "buy", b: "buy", sell: "sell", sold: "sell", s: "sell", deposit: "deposit", withdraw: "withdraw", withdrawal: "withdraw" };

// The same trade always gets the same id, so re-importing a statement or
// re-syncing fills never doubles anything up.
const tradeId = (trade: Omit<Trade, "id">) =>
  trade.reference
    ? `${trade.source}:${trade.venue.toLowerCase()}:${trade.reference}`.slice(0, 200)
    : `${trade.source}:${createHash("sha256").update([trade.date, trade.symbol, trade.side, trade.quantity, trade.price, trade.venue].join("|")).digest("hex").slice(0, 24)}`;

export function normalizeTrade(input: Record<string, unknown>, source: Trade["source"] = "manual"): { trade?: Trade; error?: string } {
  const date = text(input.date ?? input.trade_date, 10);
  const symbol = text(input.symbol, 40).toUpperCase();
  const side = SIDE_WORDS[text(input.side ?? input.action ?? input.type, 20).toLowerCase()];
  const quantity = Math.abs(number(input.quantity ?? input.qty ?? input.shares ?? input.units));
  const price = input.price === undefined || input.price === "" ? 0 : number(input.price);
  const fees = input.fees === undefined || input.fees === "" ? 0 : Math.abs(number(input.fees ?? input.fee));
  if (!isDate(date)) return { error: "date must look like 2026-12-31" };
  if (!symbol) return { error: "symbol is required" };
  if (!side) return { error: "side must be buy, sell, deposit or withdraw" };
  if (!(quantity > 0)) return { error: "quantity must be a number above 0" };
  if (!Number.isFinite(price) || price < 0) return { error: "price must be a number" };
  if (!Number.isFinite(fees)) return { error: "fees must be a number" };
  const base = {
    date,
    symbol,
    side,
    quantity,
    price,
    currency: (text(input.currency, 3) || "USD").toUpperCase(),
    fees,
    venue: text(input.venue ?? input.broker ?? input.exchange, 60),
    reference: text(input.reference ?? input.ref ?? input.order_id ?? input.tx, 120),
    evidenceUrl: text(input.evidenceUrl ?? input.evidence_url ?? input.evidence, 500),
    note: text(input.note ?? input.notes, 300),
    source,
  };
  if (base.evidenceUrl && !/^https:\/\//i.test(base.evidenceUrl)) return { error: "evidence must be an https:// link" };
  return { trade: { id: text(input.id, 200) || tradeId(base), ...base } };
}

type Row = {
  trade_id: string; trade_date: string; symbol: string; side: Side; quantity: number; price: number; currency: string;
  fees: number; venue: string; reference: string; evidence_url: string; note: string; source: Trade["source"];
};

const fromRow = (row: Row): Trade => ({
  id: row.trade_id, date: row.trade_date, symbol: row.symbol, side: row.side, quantity: Number(row.quantity), price: Number(row.price),
  currency: row.currency, fees: Number(row.fees), venue: row.venue, reference: row.reference, evidenceUrl: row.evidence_url, note: row.note, source: row.source,
});

export async function listTrades(upTo?: string): Promise<Trade[]> {
  const rows = await chQuery<Row>(
    `SELECT trade_id, toString(trade_date) AS trade_date, symbol, side, quantity, price, currency, fees, venue, reference, evidence_url, note, source
     FROM reserve_trades FINAL WHERE deleted = 0 ${upTo ? "AND trade_date <= {upTo:Date}" : ""} ORDER BY trade_date, symbol, trade_id`,
    upTo ? { upTo } : undefined
  );
  return rows.map(fromRow);
}

export async function saveTrades(trades: Trade[]) {
  const now = chTime();
  for (let i = 0; i < trades.length; i += 1000) {
    await chInsert(
      "reserve_trades",
      trades.slice(i, i + 1000).map((t) => ({
        trade_id: t.id, trade_date: t.date, symbol: t.symbol, side: t.side, quantity: t.quantity, price: t.price, currency: t.currency,
        fees: t.fees, venue: t.venue, reference: t.reference, evidence_url: t.evidenceUrl, note: t.note, source: t.source,
        deleted: 0, created_at: now, updated_at: now,
      }))
    );
  }
}

export async function removeTrade(id: string) {
  const [row] = await chQuery<Row>(
    "SELECT trade_id, toString(trade_date) AS trade_date, symbol, side, quantity, price, currency, fees, venue, reference, evidence_url, note, source FROM reserve_trades FINAL WHERE trade_id = {id:String} AND deleted = 0 LIMIT 1",
    { id }
  );
  if (!row) return false;
  const now = chTime();
  await chInsert("reserve_trades", [{ ...row, deleted: 1, created_at: now, updated_at: now }]);
  return true;
}

// ---------- CSV (broker statements, spreadsheets) ----------

export function parseCsv(source: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let quoted = false;
  for (let i = 0; i < source.length; i++) {
    const ch = source[i];
    if (quoted) {
      if (ch === '"' && source[i + 1] === '"') { cell += '"'; i++; }
      else if (ch === '"') quoted = false;
      else cell += ch;
    } else if (ch === '"') quoted = true;
    else if (ch === ",") { row.push(cell); cell = ""; }
    else if (ch === "\n" || ch === "\r") {
      if (ch === "\r" && source[i + 1] === "\n") i++;
      row.push(cell); cell = "";
      if (row.some((value) => value.trim())) rows.push(row);
      row = [];
    } else cell += ch;
  }
  row.push(cell);
  if (row.some((value) => value.trim())) rows.push(row);
  return rows;
}

export const CSV_COLUMNS = ["date", "symbol", "side", "quantity", "price", "currency", "fees", "venue", "reference", "evidence_url", "note"];

// Columns are matched by header name (any order, case-insensitive); see
// CSV_COLUMNS. Returns the valid trades and a line-numbered list of problems.
export function tradesFromCsv(source: string) {
  const [header = [], ...body] = parseCsv(source);
  const names = header.map((name) => name.trim().toLowerCase().replace(/\s+/g, "_"));
  const trades: Trade[] = [];
  const errors: string[] = [];
  body.forEach((cells, index) => {
    const record: Record<string, unknown> = {};
    names.forEach((name, column) => (record[name] = cells[column] ?? ""));
    const { trade, error } = normalizeTrade(record, "csv");
    if (trade) trades.push(trade);
    else errors.push(`Line ${index + 2}: ${error}`);
  });
  return { trades, errors };
}

const csvCell = (value: unknown) => {
  const s = String(value ?? "");
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};
export const tradesToCsv = (trades: Trade[]) =>
  [[...CSV_COLUMNS, "source", "id"].join(","), ...trades.map((t) => [t.date, t.symbol, t.side, t.quantity, t.price, t.currency, t.fees, t.venue, t.reference, t.evidenceUrl, t.note, t.source, t.id].map(csvCell).join(","))].join("\n");

// ---------- Hyperliquid fills ----------

// Every fill of the reserve's Hyperliquid accounts, stored as trades with
// the on-chain transaction as evidence. Symbols are "HL:<market>".
export async function syncHyperliquidFills() {
  let saved = 0;
  for (const account of perpAccounts()) {
    let start = Date.UTC(2023, 0, 1);
    for (let page = 0; page < 10; page++) {
      const response = await fetch("https://api.hyperliquid.xyz/info", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ type: "userFillsByTime", user: account.address, startTime: start, aggregateByTime: false }),
      });
      if (!response.ok) throw new Error(`Hyperliquid answered ${response.status}`);
      const fills = (await response.json()) as any[];
      if (!Array.isArray(fills) || !fills.length) break;
      const trades = fills.map((fill): Trade => {
        const base = {
          date: new Date(Number(fill.time)).toISOString().slice(0, 10),
          symbol: `HL:${String(fill.coin).toUpperCase()}`,
          side: (fill.side === "B" ? "buy" : "sell") as Side,
          quantity: Math.abs(Number(fill.sz)),
          price: Number(fill.px),
          currency: "USD",
          fees: Math.abs(Number(fill.fee) || 0),
          venue: "Hyperliquid",
          reference: `${fill.hash}#${fill.tid}`,
          evidenceUrl: `https://app.hyperliquid.xyz/explorer/tx/${fill.hash}`,
          note: `${account.label}: ${fill.dir}${Number(fill.closedPnl) ? `, closed P&L ${Number(fill.closedPnl).toFixed(2)}` : ""}`,
          source: "hyperliquid" as const,
        };
        return { id: tradeId(base), ...base };
      });
      await saveTrades(trades);
      saved += trades.length;
      if (fills.length < 2000) break;
      start = Math.max(...fills.map((fill) => Number(fill.time))) + 1;
    }
  }
  return saved;
}

// ---------- Audit ----------

export type AuditLine = {
  symbol: string;
  name: string;
  kind: AssetConfig["kind"];
  recordedQuantity: number | null;
  ledgerQuantity: number;
  trades: number;
  missingEvidence: number;
  priceUsd: number | null;
  valueUsd: number | null;
  status: "reconciled" | "mismatch" | "no record" | "not held" | "on-chain verified" | "needs valuation";
  issue: string | null;
};

export type AuditReport = {
  asOf: string;
  generatedAt: string;
  holdingsSource: string;
  holdingsAsOf: string;
  lines: AuditLine[];
  perps: { symbol: string; fills: number; netQuantity: number }[];
  totals: { valueUsd: number; trades: number; missingEvidence: number; open: number };
  ready: boolean;
};

const CLOSE = 1e-6;

export async function buildAudit(asOf: string, origin: string): Promise<AuditReport> {
  const [holdings, trades] = await Promise.all([getReserveHoldings(), listTrades(asOf)]);
  const assets = holdings.assets;

  const bySymbol = new Map<string, Trade[]>();
  for (const trade of trades) bySymbol.set(trade.symbol, [...(bySymbol.get(trade.symbol) || []), trade]);
  const net = (list: Trade[]) => list.reduce((sum, t) => sum + (t.side === "buy" || t.side === "deposit" ? t.quantity : -t.quantity), 0);
  const lacking = (list: Trade[]) => list.filter((t) => !t.reference && !t.evidenceUrl).length;

  // Prices (USD) from the site's own market data; purchase-recorded positions
  // get their share count from it too. The on-chain lines from the treasury scan.
  const market = assets.filter((asset) => asset.kind === "market");
  const purchases: Record<string, AssetConfig["purchase"]> = {};
  market.forEach((asset) => asset.purchase && asset.quantity == null && (purchases[asset.symbol] = asset.purchase));
  const [quotes, treasury] = await Promise.all([
    fetch(new URL("/api/market-data", origin), {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ symbols: [...market.map((asset) => asset.symbol), "MOCOIN"], baseCurrency: "USD", purchases }),
    }).then((r) => (r.ok ? r.json() : {})).catch(() => ({} as Record<string, any>)),
    fetch(new URL("/api/treasury/balances", origin)).then((r) => (r.ok ? (r.json() as Promise<TreasuryResponse>) : null)).catch(() => null),
  ]);
  const usdCad = Number(Object.values(quotes as Record<string, any>).find((q: any) => q?.usdCadRate)?.usdCadRate) || 1.37;

  const lines: AuditLine[] = assets.map((asset) => {
    const list = bySymbol.get(asset.symbol.toUpperCase()) || [];
    bySymbol.delete(asset.symbol.toUpperCase());
    const ledgerQuantity = net(list);
    const base = { symbol: asset.symbol, name: asset.name, kind: asset.kind, ledgerQuantity, trades: list.length, missingEvidence: lacking(list) };

    if (asset.kind === "onchain") {
      const valueUsd = treasury?.totals ? (asset.symbol === "MoCoin" ? treasury.totals.moCoinValueUsd : treasury.totals.lpValueUsd) : null;
      return { ...base, recordedQuantity: null, priceUsd: null, valueUsd, status: treasury?.configured ? "on-chain verified" : "needs valuation",
        issue: treasury?.configured ? null : "Set TREASURY_WALLET_ADDRESS so the treasury wallet is read on-chain." };
    }
    if (asset.kind === "manual") {
      const preSeed = asset.category === "Pre-Seed" ? treasury?.preSeed?.valueUsd || 0 : 0;
      const manual = asset.manualValue == null ? null : asset.currency === "CAD" ? asset.manualValue / usdCad : asset.manualValue;
      const valueUsd = manual == null && !preSeed ? null : (manual || 0) + preSeed;
      return { ...base, recordedQuantity: null, priceUsd: null, valueUsd, status: preSeed ? "on-chain verified" : "needs valuation",
        issue: manual == null ? (preSeed ? "Pool holdings verified on-chain; add a dated valuation for any off-chain pre-seed investments." : "No dated valuation recorded.") : null };
    }

    const quote = (quotes as Record<string, any>)[asset.symbol];
    const recordedQuantity = asset.kind === "cash" ? asset.quantity ?? null : asset.quantity ?? (quote?.purchase?.quantity as number | undefined) ?? null;
    const priceUsd = asset.kind === "cash" ? (asset.currency === "CAD" ? 1 / usdCad : 1) : Number(quote?.c) || null;
    const valueUsd = recordedQuantity != null && priceUsd != null ? recordedQuantity * priceUsd : null;
    const held = (recordedQuantity || 0) > 0;
    let status: AuditLine["status"];
    let issue: string | null = null;
    if (!held && Math.abs(ledgerQuantity) < CLOSE) status = "not held";
    else if (!list.length) {
      status = "no record";
      issue = asset.kind === "cash" ? "Add the statement balance as a deposit (with the statement as evidence)." : "No buys on record: add the trade confirmations.";
    } else if (Math.abs(ledgerQuantity - (recordedQuantity || 0)) <= Math.max(CLOSE, Math.abs(recordedQuantity || 0) * 1e-4)) status = "reconciled";
    else {
      status = "mismatch";
      issue = `Holdings say ${recordedQuantity ?? 0}, the trades add up to ${Number(ledgerQuantity.toFixed(8))}.`;
    }
    if (!issue && list.length && lacking(list)) issue = `${lacking(list)} trade(s) without a reference or evidence link.`;
    return { ...base, recordedQuantity, priceUsd, valueUsd, status, issue };
  });

  // Trades for symbols the holdings don't list: perps, or assets sold out.
  const perps: AuditReport["perps"] = [];
  for (const [symbol, list] of Array.from(bySymbol.entries())) {
    if (symbol.startsWith("HL:")) perps.push({ symbol, fills: list.length, netQuantity: net(list) });
    else {
      const ledgerQuantity = net(list);
      lines.push({ symbol, name: "Not in holdings", kind: "market", recordedQuantity: 0, ledgerQuantity, trades: list.length, missingEvidence: lacking(list), priceUsd: null, valueUsd: null,
        status: Math.abs(ledgerQuantity) < CLOSE ? "reconciled" : "mismatch",
        issue: Math.abs(ledgerQuantity) < CLOSE ? null : `Trades leave ${Number(ledgerQuantity.toFixed(8))} but it isn't in the holdings.` });
    }
  }

  const open = lines.filter((line) => line.status === "mismatch" || line.status === "no record" || line.status === "needs valuation" || line.missingEvidence > 0).length;
  return {
    asOf,
    generatedAt: new Date().toISOString(),
    holdingsSource: holdings.source,
    holdingsAsOf: holdings.holdingsAsOf,
    lines,
    perps,
    totals: {
      valueUsd: lines.reduce((sum, line) => sum + (line.valueUsd || 0), 0),
      trades: trades.length,
      missingEvidence: trades.filter((t) => !t.reference && !t.evidenceUrl).length,
      open,
    },
    ready: open === 0,
  };
}

export async function saveAudit(report: AuditReport) {
  const id = `${report.asOf}-${report.generatedAt.replace(/[^0-9]/g, "").slice(0, 14)}`;
  await chInsert("reserve_audits", [{ audit_id: id, as_of: report.asOf, report: JSON.stringify(report), created_at: chTime() }]);
  return id;
}

export async function listAudits() {
  const rows = await chQuery<{ audit_id: string; as_of: string; report: string }>(
    "SELECT audit_id, toString(as_of) AS as_of, report FROM reserve_audits FINAL ORDER BY created_at DESC LIMIT 50"
  );
  return rows.map((row) => {
    const report = JSON.parse(row.report) as AuditReport;
    return { id: row.audit_id, asOf: row.as_of, generatedAt: report.generatedAt, valueUsd: report.totals.valueUsd, open: report.totals.open, ready: report.ready };
  });
}

export async function getAudit(id: string): Promise<AuditReport | null> {
  const [row] = await chQuery<{ report: string }>("SELECT report FROM reserve_audits FINAL WHERE audit_id = {id:String} LIMIT 1", { id });
  return row ? (JSON.parse(row.report) as AuditReport) : null;
}

export const auditToCsv = (report: AuditReport) =>
  [
    ["symbol", "name", "kind", "recorded_quantity", "ledger_quantity", "trades", "missing_evidence", "price_usd", "value_usd", "status", "issue"].join(","),
    ...report.lines.map((l) => [l.symbol, l.name, l.kind, l.recordedQuantity ?? "", l.ledgerQuantity, l.trades, l.missingEvidence, l.priceUsd ?? "", l.valueUsd ?? "", l.status, l.issue ?? ""].map(csvCell).join(",")),
  ].join("\n");
