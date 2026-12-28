import { NextResponse } from "next/server";
import { isClickHouseConfigured } from "@/lib/clickhouse";
import { readTab } from "@/lib/googleSheets";
import { isWalletAddress } from "@/lib/moAuth";
import { addMembership, ensureAccount, linkIdentity } from "@/lib/platform/identity";
import { ANK_ACCOUNT_ROLE } from "@/lib/ankAuth";
import { isAdmin } from "@/lib/platform/keys";
import { importNewsletterRows } from "@/lib/newsletter";
import { importSheetBookings } from "@/lib/bookingImport";
import { importClientsFromSheet } from "@/lib/clientStore";
import { importReserve } from "@/lib/reserveStore";
import { fileReserve, sheetReserve } from "@/lib/reserveHoldings";
import { filePools, sheetPools } from "@/lib/trackedPools";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

// One-time move off Google Sheets: the "Ank Accounts" tab (and ANK_ACCOUNTS)
// become Mo ID accounts with Ank memberships, wallets included; the
// "Newsletter" tab becomes the newsletter table; the "Bookings" tab becomes
// the bookings table; the "Clients" and "Ledger" tabs become the clients and
// client_ledger tables; "Reserve Holdings", "Reserve Settings" and "MoCoin
// Pools" become the reserve tables. Safe to run again: existing
// accounts and subscribers are kept, not duplicated.
//   curl -X POST https://modevz.ca/api/platform/admin/import -H "Authorization: Bearer $MO_PLATFORM_ADMIN_KEY"
export async function POST(req: Request) {
  if (!isAdmin(req)) return NextResponse.json({ error: "Not authorized." }, { status: 401 });
  if (!isClickHouseConfigured()) return NextResponse.json({ error: "CLICKHOUSE_URL isn't set." }, { status: 503 });

  const spreadsheetId = process.env.GOOGLE_SHEET_ID;
  const sheetsReady = Boolean(spreadsheetId && process.env.GOOGLE_CLIENT_EMAIL && process.env.GOOGLE_PRIVATE_KEY);
  const report = { accounts: { created: 0, existing: 0, wallets: 0, walletConflicts: 0 }, newsletter: { added: 0, skipped: 0 }, bookings: { added: 0, skipped: 0 }, clients: { added: 0, skipped: 0 }, ledger: { added: 0, skipped: 0 }, reserve: null as null | Awaited<ReturnType<typeof importReserve>>, errors: [] as string[] };

  // Ank accounts: sheet rows (Name, Email, Wallet), then ANK_ACCOUNTS entries.
  const accounts: { name: string; email: string; wallet?: string }[] = [];
  if (sheetsReady) {
    try {
      const rows = await readTab(spreadsheetId!, "Ank Accounts", ["Name", "Email", "Wallet"]);
      for (const row of rows.slice(1)) accounts.push({ name: String(row[0] ?? "").trim(), email: String(row[1] ?? "").trim(), wallet: String(row[2] ?? "").trim() });
    } catch (error: any) {
      report.errors.push(`Ank Accounts: ${error?.message || error}`);
    }
  }
  for (const part of (process.env.ANK_ACCOUNTS || "").split(",")) {
    const match = part.trim().match(/^(.*?)\s*<([^>]+)>$/) || [null, "", part.trim()];
    if (match[2]) accounts.push({ name: String(match[1] || "").trim(), email: String(match[2]).trim() });
  }
  for (const entry of accounts) {
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(entry.email)) continue;
    try {
      const { account, created } = await ensureAccount({ kind: "email", value: entry.email }, { name: entry.name || undefined });
      // The Ank account-holder role (signing in alone never grants it).
      await addMembership(account.id, "ank", ANK_ACCOUNT_ROLE);
      report.accounts[created ? "created" : "existing"]++;
      if (entry.wallet && isWalletAddress(entry.wallet)) {
        const linked = await linkIdentity(account.id, { kind: "solana", value: entry.wallet });
        report.accounts[linked.ok ? "wallets" : "walletConflicts"]++;
      }
    } catch (error: any) {
      report.errors.push(`${entry.email}: ${error?.message || error}`);
    }
  }

  // Newsletter: Timestamp, Email, Source.
  if (sheetsReady) {
    try {
      const rows = await readTab(spreadsheetId!, "Newsletter", ["Timestamp", "Email", "Source"]);
      const result = await importNewsletterRows(rows.slice(1).map((row) => ({ time: String(row[0] ?? ""), email: String(row[1] ?? ""), source: String(row[2] ?? "") })));
      report.newsletter = result;
    } catch (error: any) {
      report.errors.push(`Newsletter: ${error?.message || error}`);
    }
    try {
      report.bookings = await importSheetBookings();
    } catch (error: any) {
      report.errors.push(`Bookings: ${error?.message || error}`);
    }
    try {
      const moved = await importClientsFromSheet();
      report.clients = moved.clients;
      report.ledger = moved.ledger;
    } catch (error: any) {
      report.errors.push(`Clients: ${error?.message || error}`);
    }
    try {
      // Empty tabs (never filled) fall back to the files the site uses.
      const [holdings, pools] = await Promise.all([sheetReserve(spreadsheetId!), sheetPools(spreadsheetId!)]);
      const file = fileReserve();
      report.reserve = await importReserve({
        assets: holdings.assets.length ? holdings.assets : file.assets,
        holdingsAsOf: holdings.holdingsAsOf || file.holdingsAsOf,
        pools: pools.length ? pools : filePools().map((address) => ({ address, note: "" })),
      });
    } catch (error: any) {
      report.errors.push(`Reserve: ${error?.message || error}`);
    }
  } else {
    report.errors.push("Google Sheets isn't configured, so only ANK_ACCOUNTS was imported.");
  }

  return NextResponse.json({ ok: report.errors.length === 0, ...report });
}
