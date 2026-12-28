# Mo platform: accounts and sign-in on ClickHouse

Mo ID is one account per person, shared by Mo, Ank, Blot and Metaparlour.
Accounts, the emails and wallets that sign in to them, and project
memberships are stored in ClickHouse on our own servers. On-chain facts
(wallet ownership, MoCoin balances, the reserve) are still read from the
chains themselves.

Phase 1 moved sign-in, accounts, Ank's account list and the newsletter off
Google Sheets. Phase 2 (payments) adds one payment service for every
project, with its ledger in ClickHouse: Stripe (card or ACH), PayPal,
Interac e-Transfer and bank deposit. Bookings, clients and the
reserve sheets stay where they are for now.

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
   | `MO_PLATFORM_WEBHOOKS` | optional: where each project gets payment updates, `metaparlour:https://…` |
   | `PAYPAL_WEBHOOK_ID` | the PayPal webhook's id (see Provider webhooks) |
   | `ETRANSFER_EMAIL` | optional: the address customers send Interac e-Transfers to (turns e-Transfer on) |
   | `BANK_DEPOSIT_DETAILS` | optional: account details shown for bank deposits, `\n` between lines (turns bank deposit on) |
   | `PAYMENTS_INBOX` | optional: where e-Transfer and deposit confirmations go (default josh@modevz.ca) |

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
| `payments` | Every Stripe and PayPal payment, any project: amount, status, refunds, who paid |
| `payment_events` | What happened to each payment (webhooks, captures, callbacks) |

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

### Payments

You need ClickHouse plus at least one way to pay:

| Provider | Method | Currencies | Needs |
| --- | --- | --- | --- |
| `stripe` | `card` (default; Apple Pay and Google Pay too when switched on in Stripe) | USD, CAD | `STRIPE_SECRET_KEY` |
| `stripe` | `ach`: US bank debit, settles in about 4 business days | USD | the same key, plus ACH Direct Debit switched on in Stripe's payment methods |
| `paypal` | | USD, CAD | `PAYPAL_CLIENT_SECRET` |
| `etransfer` | Interac e-Transfer | CAD | `ETRANSFER_EMAIL`, `RESEND_API_KEY` |
| `bank` | bank deposit or wire | USD, CAD | `BANK_DEPOSIT_DETAILS`, `RESEND_API_KEY` |

`GET /payments/methods` lists what's switched on, with the currencies each
takes.

```http
POST /payments
{
  "provider": "stripe" | "paypal" | "etransfer" | "bank",
  "method": "card" | "ach",         // Stripe only; default card
  "amountCents": 2500,              // 50 to 5,000,000
  "currency": "usd" | "cad",        // default: the method's first currency
  "description": "Limelight ticket",
  "successUrl": "https://limelight.metaparlour.io/thanks",
  "cancelUrl": "https://metaparlour.io/cart",
  "reference": "order-77",          // optional: your own order id
  "email": "fan@example.com",       // optional
  "accountId": "<Mo ID account>",   // optional
  "metadata": { "seat": "A1" }      // optional, up to 20 string values
}
→ { "payment": { … }, "url": "<Stripe Checkout, PayPal, or Mo's pay page>" }
```

Send the customer to `url`. They come back to `successUrl` (or
`cancelUrl`) with `?payment=<id>` added. Both URLs must be https pages on
your project's domains. PayPal payments pass through Mo first, which
captures the payment and then redirects to your page.

Don't trust the redirect itself: read the payment and fulfil only when
`status` is `paid`.

**e-Transfer and bank deposit.** `url` is `https://modevz.ca/pay/<id>`. That
page shows the amount, where to send the money, and a reference code
(`referenceCode`, such as `MO-96R4ET`) for the customer to quote. The customer also gets
those instructions by email if you gave one. They return to `successUrl`
with `status=pending`. The payment stays `pending` until the owner confirms
it from the emailed link (money received → `paid`, not received →
`canceled`), which also sends your callback.

**ACH.** After the customer finishes Stripe Checkout the payment stays
`pending` while the debit settles. It becomes `paid` (or `failed` if the bank
returns it) a few days later, through Stripe's webhook and your callback.

```http
GET /payments/<id>
→ { "payment": { "id", "status", "provider", "method", "referenceCode", "amount", "amountCents", "refundedCents",
                 "currency", "description", "reference", "accountId", "email",
                 "metadata", "createdAt", "updatedAt" } }

GET /payments?reference=order-77      (or ?accountId=…, newest first)
→ { "payments": [ … ] }
```

`status` is `pending`, `paid`, `failed`, `canceled` (the checkout expired, or a transfer wasn't received)
or `refunded` (fully; `refundedCents` shows partial refunds). Reading a
pending payment checks with Stripe or PayPal first, so it's current the
moment the customer returns.

**Callbacks.** Set `MO_PLATFORM_WEBHOOKS` to
`metaparlour:https://metaparlour.io/api/mo/payments,…`. On each status change,
Mo POSTs `{ "type": "payment.paid", "payment": { … } }` with the header
`X-Mo-Signature: t=<unix time>,v1=<hex>`, where `v1` is the HMAC-SHA256 of
`"<t>.<raw body>"` keyed with your project key. Check the signature, reject
anything older than 5 minutes, and treat callbacks as hints: the payment you
read back is the truth.

### Provider webhooks (set these up once)

- **Stripe** (`STRIPE_WEBHOOK_SECRET`) → `https://modevz.ca/api/stripe/webhook`
  with these events: `checkout.session.completed`,
  `checkout.session.async_payment_succeeded`,
  `checkout.session.async_payment_failed`, `checkout.session.expired`,
  `invoice.paid`, `charge.refunded`.
- **PayPal** (`PAYPAL_WEBHOOK_ID`, the id PayPal shows for the webhook) →
  `https://modevz.ca/api/paypal/webhook` with these events:
  `CHECKOUT.ORDER.APPROVED`, `PAYMENT.CAPTURE.COMPLETED`,
  `PAYMENT.CAPTURE.DENIED`, `PAYMENT.CAPTURE.REFUNDED`,
  `PAYMENT.SALE.COMPLETED`.

Mo's own payments go into the same ledger (project `mo`): paid bookings by
Stripe or PayPal (kind `booking`) and every MoPass subscription charge (kind
`mopass`). Each status change is also logged in `payment_events`.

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
