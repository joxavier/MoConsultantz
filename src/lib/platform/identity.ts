import { createHash, createHmac } from "crypto";
import { chInsert, chQuery, chTime, isClickHouseConfigured } from "@/lib/clickhouse";
import type { ProjectKey } from "@/lib/platform/projects";

// Mo ID accounts in ClickHouse: one account per person, shared by every
// project, with the emails and wallets that sign in to it and the projects it
// belongs to. See src/lib/platform/schema.ts for the tables.

export type IdentityKind = "email" | "solana" | "sui" | "xrp" | "btc";
export const IDENTITY_KINDS: IdentityKind[] = ["email", "solana", "sui", "xrp", "btc"];

export type Identity = { kind: IdentityKind; value: string };

export type Account = {
  id: string;
  name: string;
  email: string;
  createdAt: string;
  identities: Identity[];
  projects: string[];
};

export const isIdentityStoreConfigured = isClickHouseConfigured;

export function normalizeIdentity(kind: IdentityKind, value: string): Identity {
  const trimmed = value.trim();
  return { kind, value: kind === "email" || kind === "sui" ? trimmed.toLowerCase() : trimmed };
}

// The account created by a given first identity always gets the same id, so
// two sign-ins racing to create it end up as one account, not two.
function accountIdFor(identity: Identity) {
  const hex = createHash("sha256").update(`mo-account:${identity.kind}:${identity.value}`).digest("hex");
  const variant = ((parseInt(hex[16], 16) & 0x3) | 0x8).toString(16);
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-5${hex.slice(13, 16)}-${variant}${hex.slice(17, 20)}-${hex.slice(20, 32)}`;
}

const defaultName = (identity: Identity) =>
  identity.kind === "email" ? identity.value.split("@")[0] : `${identity.value.slice(0, 4)}…${identity.value.slice(-4)}`;

export async function findAccountId(identity: Identity): Promise<string | null> {
  const { kind, value } = normalizeIdentity(identity.kind, identity.value);
  const rows = await chQuery<{ account_id: string }>(
    "SELECT account_id FROM identities FINAL WHERE kind = {kind:String} AND value = {value:String} AND removed = 0 LIMIT 1",
    { kind, value },
  );
  return rows[0]?.account_id ?? null;
}

export async function getAccount(id: string): Promise<Account | null> {
  const [accounts, identities, memberships] = await Promise.all([
    chQuery<{ account_id: string; name: string; email: string; created_at: string }>(
      "SELECT account_id, name, email, created_at FROM accounts FINAL WHERE account_id = {id:UUID} AND status = 'active' LIMIT 1",
      { id },
    ),
    chQuery<{ kind: IdentityKind; value: string }>(
      "SELECT kind, value FROM identities FINAL WHERE account_id = {id:UUID} AND removed = 0 ORDER BY verified_at",
      { id },
    ),
    chQuery<{ project: string }>("SELECT project FROM memberships FINAL WHERE account_id = {id:UUID} AND removed = 0 ORDER BY joined_at", { id }),
  ]);
  const row = accounts[0];
  if (!row) return null;
  return {
    id: row.account_id,
    name: row.name,
    email: row.email,
    createdAt: row.created_at,
    identities: identities.map(({ kind, value }) => ({ kind, value })),
    projects: memberships.map((m) => m.project),
  };
}

export async function findAccount(identity: Identity) {
  const id = await findAccountId(identity);
  return id ? getAccount(id) : null;
}

export async function addMembership(accountId: string, project: ProjectKey, role = "member") {
  const time = chTime();
  await chInsert("memberships", [{ project, account_id: accountId, role, removed: 0, joined_at: time, updated_at: time }]);
}

// The account an identity signs in to, created (with a membership in
// `project`) if it doesn't exist yet.
export async function ensureAccount(identity: Identity, options: { project?: ProjectKey; name?: string } = {}) {
  const normalized = normalizeIdentity(identity.kind, identity.value);
  const existing = await findAccount(normalized);
  if (existing) {
    if (options.project && !existing.projects.includes(options.project)) {
      await addMembership(existing.id, options.project);
      existing.projects.push(options.project);
    }
    return { account: existing, created: false };
  }

  const id = accountIdFor(normalized);
  const time = chTime();
  await chInsert("accounts", [
    {
      account_id: id,
      name: (options.name || defaultName(normalized)).slice(0, 120),
      email: normalized.kind === "email" ? normalized.value : "",
      status: "active",
      created_at: time,
      updated_at: time,
    },
  ]);
  await chInsert("identities", [{ ...normalized, account_id: id, removed: 0, verified_at: time, updated_at: time }]);
  if (options.project) await addMembership(id, options.project);
  return { account: (await getAccount(id))!, created: true };
}

// Adds a proven identity to an account. Refuses one that belongs to another
// account (it has to be removed there first).
export async function linkIdentity(accountId: string, identity: Identity): Promise<{ ok: true } | { ok: false; reason: "taken" }> {
  const normalized = normalizeIdentity(identity.kind, identity.value);
  const owner = await findAccountId(normalized);
  if (owner && owner !== accountId) return { ok: false, reason: "taken" };
  if (owner === accountId) return { ok: true };
  const time = chTime();
  await chInsert("identities", [{ ...normalized, account_id: accountId, removed: 0, verified_at: time, updated_at: time }]);
  // An account made from a wallet gets its first email as its contact email.
  if (normalized.kind === "email") {
    const account = await getAccount(accountId);
    if (account && !account.email) {
      await chInsert("accounts", [{ account_id: accountId, name: account.name, email: normalized.value, status: "active", created_at: chTime(new Date(account.createdAt)), updated_at: chTime() }]);
    }
  }
  return { ok: true };
}

// Accounts in a project. `role` narrows it: signing in only ever adds a
// plain "member"; roles such as Ank's "account" (a business account holder)
// are granted by an admin or the Sheets import, never by signing in.
export async function projectMembers(project: ProjectKey, role?: string): Promise<Account[]> {
  const rows = await chQuery<{ account_id: string }>(
    `SELECT account_id FROM memberships FINAL WHERE project = {project:String} AND removed = 0${role ? " AND role = {role:String}" : ""}`,
    { project, role },
  );
  const accounts = await Promise.all(rows.map((row) => getAccount(row.account_id)));
  return accounts.filter((a): a is Account => !!a);
}

// ---------- sign-in events ----------

const hashKey = () => process.env.MO_AUTH_SECRET || process.env.ANK_AUTH_SECRET || process.env.NEXTAUTH_SECRET || "mo";
const keyedHash = (value: string) => (value ? createHmac("sha256", hashKey()).update(value).digest("hex").slice(0, 32) : "");

export type AuthEvent = {
  project: ProjectKey;
  event: "email_code_sent" | "email_verified" | "wallet_verified" | "signin_failed" | "signout";
  identity?: Identity;
  accountId?: string | null;
  ip?: string;
  ok?: boolean;
};

// Never throws and never delays sign-in for long: the log is best effort.
export async function logAuthEvent(event: AuthEvent) {
  if (!isClickHouseConfigured()) return;
  try {
    await chInsert("auth_events", [
      {
        ts: chTime(),
        project: event.project,
        event: event.event,
        kind: event.identity?.kind ?? "",
        identity_hash: event.identity ? keyedHash(`${event.identity.kind}:${normalizeIdentity(event.identity.kind, event.identity.value).value}`) : "",
        account_id: event.accountId ?? null,
        ip_hash: keyedHash(event.ip || ""),
        ok: event.ok === false ? 0 : 1,
      },
    ]);
  } catch (error: any) {
    console.error("[mo-id] couldn't log a sign-in event:", error?.message || error);
  }
}
