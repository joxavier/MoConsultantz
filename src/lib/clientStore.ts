import { createHash, randomUUID } from "crypto";
import { chInsert, chQuery, chTime, isClickHouseConfigured } from "@/lib/clickhouse";
import { readClientsSheet, readLedgerSheet, readRawLedgerSheet, signedEntry, type LedgerEntry, type SheetClient } from "@/lib/clientsSheet";
import type { BaseCurrency } from "@/lib/treasury/types";

// Where client portfolios are kept: the ClickHouse clients and client_ledger
// tables once CLICKHOUSE_URL is set, else the Clients and Ledger tabs of the
// Google Sheet (see clientsSheet.ts). With ClickHouse they are edited through
// /api/platform/admin/clients and /api/platform/admin/clients/ledger, and
// POST /api/platform/admin/import copies the Sheet's tabs across.

export type RawLedgerEntry = { date: string; username: string; type: string; token: string; quantity: number; note: string };
export type StoredLedgerEntry = RawLedgerEntry & { id: string };

const key = (username: string) => username.trim().toLowerCase();
const currencyOf = (value: unknown): BaseCurrency | undefined => {
  const upper = String(value || "").toUpperCase();
  return upper === "CAD" || upper === "USD" ? upper : undefined;
};

// ---------- reading (used by src/lib/clients.ts) ----------

export async function readClients(): Promise<SheetClient[]> {
  if (!isClickHouseConfigured()) return readClientsSheet();
  const rows = await chQuery<any>("SELECT username, email, wallet_addresses, preferred_currency FROM clients FINAL WHERE deleted = 0 ORDER BY username_key, email");
  return rows.map((row) => ({
    username: row.username,
    email: row.email,
    walletAddresses: row.wallet_addresses || [],
    preferredCurrency: currencyOf(row.preferred_currency),
  }));
}

export async function readLedger(): Promise<LedgerEntry[]> {
  if (!isClickHouseConfigured()) return readLedgerSheet();
  return (await storedLedger()).map(signedEntry);
}

export async function storedLedger(username?: string): Promise<StoredLedgerEntry[]> {
  const rows = await chQuery<any>(
    `SELECT entry_id, date, username, type, token, quantity, note FROM client_ledger FINAL WHERE deleted = 0${username ? " AND username_key = {key:String}" : ""} ORDER BY seq, entry_id`,
    username ? { key: key(username) } : undefined,
  );
  return rows.map((row) => ({ id: row.entry_id, date: row.date, username: row.username, type: row.type, token: row.token, quantity: Number(row.quantity), note: row.note }));
}

// ---------- editing (ClickHouse only) ----------

async function accountFor(email: string) {
  try {
    const { findAccountId } = await import("@/lib/platform/identity");
    return await findAccountId({ kind: "email", value: email });
  } catch {
    return null;
  }
}

export async function saveClient(client: { username: string; email: string; walletAddresses: string[]; preferredCurrency?: string }, options: { createdAt?: Date } = {}) {
  const email = client.email.trim().toLowerCase();
  const existing = await chQuery<any>("SELECT created_at FROM clients FINAL WHERE username_key = {key:String} AND email = {email:String} LIMIT 1", { key: key(client.username), email });
  await chInsert("clients", [
    {
      username: client.username.trim(),
      username_key: key(client.username),
      email,
      wallet_addresses: Array.from(new Set(client.walletAddresses.map((w) => w.trim()).filter(Boolean))),
      preferred_currency: currencyOf(client.preferredCurrency) || "",
      account_id: await accountFor(email),
      deleted: 0,
      created_at: existing[0]?.created_at || chTime(options.createdAt),
      updated_at: chTime(),
    },
  ]);
}

export async function removeClient(username: string, email: string) {
  const rows = await chQuery<any>("SELECT * FROM clients FINAL WHERE username_key = {key:String} AND email = {email:String} AND deleted = 0 LIMIT 1", {
    key: key(username),
    email: email.trim().toLowerCase(),
  });
  if (!rows[0]) return false;
  await chInsert("clients", [{ ...rows[0], deleted: 1, updated_at: chTime() }]);
  return true;
}

export async function addLedgerEntry(entry: RawLedgerEntry, options: { id?: string; seq?: number } = {}) {
  const id = options.id || randomUUID();
  await chInsert("client_ledger", [
    {
      entry_id: id,
      seq: options.seq ?? Date.now(),
      date: entry.date.trim(),
      username: entry.username.trim(),
      username_key: key(entry.username),
      type: entry.type.trim() || "Deposit",
      token: entry.token.trim(),
      quantity: entry.quantity,
      note: entry.note.trim(),
      deleted: 0,
      created_at: chTime(),
      updated_at: chTime(),
    },
  ]);
  return id;
}

export async function removeLedgerEntry(id: string) {
  const rows = await chQuery<any>("SELECT * FROM client_ledger FINAL WHERE entry_id = {id:String} AND deleted = 0 LIMIT 1", { id });
  if (!rows[0]) return false;
  await chInsert("client_ledger", [{ ...rows[0], deleted: 1, updated_at: chTime() }]);
  return true;
}

// ---------- import from the Sheet ----------

// Clients already in ClickHouse (removed ones included) are left alone. Ledger
// rows get an id from their content and how many times that same row appeared
// before, so running it again adds nothing and keeps genuine repeats.
export async function importClientsFromSheet(source?: { clients: SheetClient[]; ledger: RawLedgerEntry[] }) {
  const clients = source ? source.clients : await readClientsSheet();
  const ledger = source ? source.ledger : await readRawLedgerSheet();
  const report = { clients: { added: 0, skipped: 0 }, ledger: { added: 0, skipped: 0 } };

  const haveClients = new Set((await chQuery<any>("SELECT DISTINCT username_key, email FROM clients")).map((row) => `${row.username_key}\n${row.email}`));
  for (const client of clients) {
    const id = `${key(client.username)}\n${client.email.trim().toLowerCase()}`;
    if (haveClients.has(id)) {
      report.clients.skipped++;
      continue;
    }
    await saveClient({ ...client, preferredCurrency: client.preferredCurrency });
    haveClients.add(id);
    report.clients.added++;
  }

  const haveEntries = new Set((await chQuery<any>("SELECT DISTINCT entry_id FROM client_ledger")).map((row) => row.entry_id));
  const seen = new Map<string, number>();
  for (let index = 0; index < ledger.length; index++) {
    const entry = ledger[index];
    const content = [entry.date, key(entry.username), entry.type, entry.token, entry.quantity, entry.note].join("\u0000");
    const occurrence = (seen.get(content) || 0) + 1;
    seen.set(content, occurrence);
    const id = `sheet-${createHash("sha256").update(`${content}\u0000${occurrence}`).digest("hex").slice(0, 32)}`;
    if (haveEntries.has(id)) {
      report.ledger.skipped++;
      continue;
    }
    await addLedgerEntry(entry, { id, seq: index });
    report.ledger.added++;
  }
  return report;
}
