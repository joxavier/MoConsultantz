import { NextResponse } from "next/server";
import { isClickHouseConfigured } from "@/lib/clickhouse";
import { isAdmin } from "@/lib/platform/keys";
import { addLedgerEntry, removeLedgerEntry, storedLedger } from "@/lib/clientStore";

export const dynamic = "force-dynamic";

const NO_STORE = { "Cache-Control": "no-store" };
const json = (body: object, status = 200) => NextResponse.json(body, { status, headers: NO_STORE });

// Client ledger entries, once clients live in ClickHouse. Quantity is entered
// as a positive number; the type decides whether it adds (Deposit, Buy,
// Transfer In, In, Reward) or takes away (Withdrawal, Sell, Transfer Out, Out,
// Fee), and an Adjustment keeps its own sign. All calls need the admin key.
//   GET    ?username=… → that client's entries (all clients without it)
//   POST   {"username","type","token","quantity","date"?,"note"?} → adds an entry, returns its id
//   DELETE {"id"} → removes an entry (to correct one, remove it and add it again)
function guard(req: Request) {
  if (!isAdmin(req)) return json({ error: "Not authorized." }, 401);
  if (!isClickHouseConfigured()) return json({ error: "CLICKHOUSE_URL isn't set; the ledger is still read from the Google Sheet." }, 503);
  return null;
}

const body = async (req: Request) => {
  try {
    const value = await req.json();
    return value && typeof value === "object" ? (value as Record<string, unknown>) : {};
  } catch {
    return {};
  }
};
const text = (value: unknown, max = 200) => (typeof value === "string" ? value.trim().slice(0, max) : "");

export async function GET(req: Request) {
  const denied = guard(req);
  if (denied) return denied;
  const username = new URL(req.url).searchParams.get("username")?.trim() || undefined;
  return json({ entries: await storedLedger(username) });
}

export async function POST(req: Request) {
  const denied = guard(req);
  if (denied) return denied;
  const input = await body(req);
  const entry = {
    username: text(input.username, 80),
    type: text(input.type, 40) || "Deposit",
    token: text(input.token, 60),
    quantity: typeof input.quantity === "number" ? input.quantity : Number(text(input.quantity, 40).replace(/[,\s]/g, "")),
    date: text(input.date, 40) || new Date().toISOString().slice(0, 10),
    note: text(input.note, 500),
  };
  if (!entry.username || !entry.token) return json({ error: "username and token are required." }, 400);
  if (!Number.isFinite(entry.quantity) || entry.quantity === 0) return json({ error: "quantity must be a non-zero number." }, 400);
  const id = await addLedgerEntry(entry);
  return json({ ok: true, id, entry });
}

export async function DELETE(req: Request) {
  const denied = guard(req);
  if (denied) return denied;
  const input = await body(req);
  const removed = await removeLedgerEntry(text(input.id, 80));
  return removed ? json({ ok: true }) : json({ error: "No such ledger entry." }, 404);
}
