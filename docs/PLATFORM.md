# Mo platform: accounts and sign-in on ClickHouse

Mo ID is one account per person, shared by Mo, Ank, Blot and Metaparlour.
Accounts, the emails and wallets that sign in to them, and project
memberships are stored in ClickHouse on our own servers. On-chain facts
(wallet ownership, MoCoin balances, the reserve) are still read from the
chains themselves.

Phase 1, which is this one, moves sign-in, accounts, Ank's account list and the newsletter
off Google Sheets. Bookings, payments, clients and the reserve sheets stay
where they are until a later phase.

Until `CLICKHOUSE_URL` is set, everything works as before: the newsletter and
Ank accounts use the Google Sheet, and email-code sign-in for people without
an Ank account stays off.

## Setting it up

1. **Run ClickHouse** (24.x or newer) and open its HTTPS interface to Vercel.
   Make a user for the site that can create tables in one database:

   ```sql
   CREATE USER mo_site IDENTIFIED BY '<long random password>';
   CREATE DATABASE IF NOT EXISTS mo;
   GRANT CREATE TABLE, SELECT, INSERT ON mo.* TO mo_site;
   GRANT CREATE DATABASE ON mo.* TO mo_site;
   ```

2. **Vercel environment variables** (Production and Preview):

   | Variable | Value |
   | --- | --- |
   | `CLICKHOUSE_URL` | `https://clickhouse.example.com:8443` |
   | `CLICKHOUSE_USER` | `mo_site` (default `default`) |
   | `CLICKHOUSE_PASSWORD` | the password above |
   | `CLICKHOUSE_DATABASE` | `mo` (the default) |
   | `MO_AUTH_SECRET` | already used for Mo ID sessions. Keep it the same in Blot's project |
   | `MO_PLATFORM_ADMIN_KEY` | a long random value (at least 24 characters) for the admin calls below |
   | `MO_PLATFORM_KEYS` | one key per project calling the API: `metaparlour:<key>,blot:<key>` |
   | `RESEND_API_KEY` | already set. Sign-in codes are emailed with it |

3. **Create the tables**. You can run this again safely:

   ```sh
   curl -X POST https://modevz.ca/api/platform/admin/migrate \
     -H "Authorization: Bearer $MO_PLATFORM_ADMIN_KEY"
   ```

4. **Copy the Google Sheet across**. This takes the "Ank Accounts" tab (with
   wallets), `ANK_ACCOUNTS` and the "Newsletter" tab. You can run it again
   safely; nothing is duplicated:

   ```sh
   curl -X POST https://modevz.ca/api/platform/admin/import \
     -H "Authorization: Bearer $MO_PLATFORM_ADMIN_KEY"
   ```

   From then on, new Ank accounts are added in ClickHouse. Give an account
   the `account` role in project `ank`; signing in alone never grants it.

## Tables

All in `src/lib/platform/schema.ts`.

| Table | What's in it |
| --- | --- |
| `accounts` | One row per person: id, name, contact email |
| `identities` | Each email or wallet (`email`, `solana`, `sui`, `xrp`, `btc`) and the account it signs in to. An identity belongs to one account |
| `memberships` | Which projects an account uses, with a role (`member`; `account` for an Ank account holder) |
| `auth_events` | Sign-ins and failures, kept for a year. Emails, wallets and IPs are stored only as keyed hashes |
| `newsletter` | Subscribers per project |

Changes are written as new rows (ReplacingMergeTree) and read with `FINAL`,
so updates and removals never need `ALTER … UPDATE`.

## Sign-in on Mo's own sites

- **Wallets**: Solana (Phantom, Solflare, Backpack), Sui, XRP Ledger
  (GemWallet) and now Bitcoin (UniSat, OKX Wallet, Bitget; BIP-322 or
  BIP-137 signatures).
- **Email code**: `POST /api/mo/auth/email/start` with `{ email }`, then
  `POST /api/mo/auth/email/verify` with `{ code }`. Any address can use it,
  for whichever project the host belongs to. Ank's sign-in page also gives a
  code to people without an Ank account. It needs ClickHouse.
- The `mo_session` cookie now also carries `a`, the account id, and `btc`.
  Blot keeps working unchanged: it copies fields it doesn't know.

## Platform API for other projects

Server to server only: the project key is a secret and must never reach a
browser. Every call is `POST` (or `GET` where noted) to
`https://modevz.ca/api/platform/v1/...` with
`Authorization: Bearer <project key>` and a JSON body. Responses are JSON. An
error comes back as `{ "error": "..." }` with a 4xx or 5xx status.

You can pass `ip` (the visitor's IP) on sign-in calls. It's stored only as a
hash in `auth_events`.

### Email code

```http
POST /auth/email/start   { "email": "pat@example.com" }
→ { "challenge": "<token>", "expiresIn": 600 }
```

This emails an 8-character code from "<Project> <bookings@modevz.ca>". Keep
`challenge`, for example in an httpOnly cookie on your site.

```http
POST /auth/email/verify  { "challenge": "<token>", "code": "ABCD-EFGH", "session": "<optional current token>" }
→ { "token": "<Mo ID session>", "account": { … } }
```

Each code allows five tries.

### Wallet

```http
POST /auth/wallet/challenge  { "chain": "solana|sui|xrp|btc", "address": "...", "domain": "limelight.metaparlour.io" }
→ { "challenge": "<token>", "message": "<text to sign>" }
```

`domain` is the site the visitor is on. It must be one of the project's
domains or a subdomain of one. Solana wallets compare it with the page.

Have the wallet sign `message`, then:

```http
POST /auth/wallet/verify  { "challenge": "<token>", "signature": "...", "publicKey": "<XRP only>", "session": "<optional>" }
→ { "token": "<Mo ID session>", "account": { … } }
```

Signature encodings: Solana and Sui base64; XRP hex plus the public key;
Bitcoin base64 (BIP-322 `bip322-simple`, or a legacy `signmessage`
signature).

### Sessions and accounts

```http
POST /session  { "token": "<Mo ID session>" }
→ { "session": { "email", "wallets": { solana, sui, xrp, btc }, "expiresAt" }, "account": { … } | null }

GET /accounts/<id>
→ { "account": { … } }   (only accounts that have used your project)
```

`account` is `{ id, name, email, identities: [{ kind, value }], projects, createdAt }`.

Tokens last 7 days. Pass the visitor's current token as `session` when they
add another email or wallet: it is then added to their account. An email or
wallet that already belongs to someone else stays with that account.

On `*.modevz.ca` (Blot), the token is the same as the `mo_session` cookie, so
one sign-in covers every Mo site.

### Adding a project

Add it to `PROJECTS` in `src/lib/platform/projects.ts` (name, domains, the
sender name for code emails), then give it a key in `MO_PLATFORM_KEYS`.

## Security notes

- Sign-in challenges are signed with keys derived from `MO_AUTH_SECRET`, one
  per purpose, so a challenge can never be used as a session (on Mo or Blot).
  A session token is accepted only if it holds session fields and nothing
  else.
- Project keys and the admin key are compared in constant time and must be
  at least 24 characters.
- ClickHouse queries use server-side parameters (`{name:Type}`), never string
  building.
