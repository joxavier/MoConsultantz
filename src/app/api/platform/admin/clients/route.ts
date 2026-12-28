import { NextResponse } from "next/server";
import { isClickHouseConfigured } from "@/lib/clickhouse";
import { isAdmin } from "@/lib/platform/keys";
import { readClients, removeClient, saveClient } from "@/lib/clientStore";

export const dynamic = "force-dynamic";

const NO_STORE = { "Cache-Control": "no-store" };
const json = (body: object, status = 200) => NextResponse.json(body, { status, headers: NO_STORE });
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const SOLANA_ADDRESS = /^[1-9A-HJ-NP-Za-km-z]{32,44}$/;

// Client portfolio access, once clients live in ClickHouse. One row per
// (username, email): the email's owner can see that client on
// /vestmentz/mocoin/clients. All calls need the admin key.
//   GET    → every client row
//   POST   {"username","email","wallets":["…"],"currency":"CAD"|"USD"} → adds or replaces that row
//   DELETE {"username","email"} → removes it
function guard(req: Request) {
  if (!isAdmin(req)) return json({ error: "Not authorized." }, 401);
  if (!isClickHouseConfigured()) return json({ error: "CLICKHOUSE_URL isn't set; clients are still read from the Google Sheet." }, 503);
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
  return json({ clients: await readClients() });
}

export async function POST(req: Request) {
  const denied = guard(req);
  if (denied) return denied;
  const input = await body(req);
  const username = text(input.username, 80);
  const email = text(input.email, 200).toLowerCase();
  const wallets = (Array.isArray(input.wallets) ? input.wallets : typeof input.wallets === "string" ? input.wallets.split(/[\s,;]+/) : [])
    .map((w) => text(w, 60))
    .filter(Boolean);
  const currency = text(input.currency, 3).toUpperCase();
  if (!username) return json({ error: "username is required." }, 400);
  if (!EMAIL.test(email)) return json({ error: "A valid email is required." }, 400);
  if (wallets.length > 20 || wallets.some((w) => !SOLANA_ADDRESS.test(w))) return json({ error: "wallets must be up to 20 Solana addresses." }, 400);
  if (currency && currency !== "CAD" && currency !== "USD") return json({ error: "currency must be CAD or USD." }, 400);
  await saveClient({ username, email, walletAddresses: wallets, preferredCurrency: currency });
  return json({ ok: true, client: { username, email, walletAddresses: wallets, preferredCurrency: currency || undefined } });
}

export async function DELETE(req: Request) {
  const denied = guard(req);
  if (denied) return denied;
  const input = await body(req);
  const removed = await removeClient(text(input.username, 80), text(input.email, 200));
  return removed ? json({ ok: true }) : json({ error: "No such client row." }, 404);
}
