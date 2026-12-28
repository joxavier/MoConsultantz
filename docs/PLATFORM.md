# Mo platform: accounts and sign-in on ClickHouse

Mo ID is one account per person, shared by Mo, Ank, Blot and Metaparlour.
Accounts, the emails and wallets that sign in to them, and project
memberships are stored in ClickHouse on our own servers. On-chain facts
(wallet ownership, MoCoin balances, the reserve) are still read from the
chains themselves.

Phase 1 moved sign-in, accounts, Ank's account list and the newsletter off
Google Sheets. Phase 2 (payments) adds one payment service for every
project, with its ledger in ClickHouse: Stripe (card or ACH), PayPal,
Interac e-Transfer, bank deposit, and crypto on Solana, Sui, the XRP Ledger
and Bitcoin. Phase 3 moves bookings, client portfolios and the Strategic
Reserve into ClickHouse. (Art by Jyxdi keeps its own Sheet, edited from its
admin page.)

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
   | `SOLANA_PAY_ADDRESS` | optional: your Solana wallet for SOL and USDC payments (turns Solana on) |
   | `SUI_PAY_ADDRESS` | optional: your Sui wallet (turns Sui on) |
   | `XRP_PAY_ADDRESS` | optional: your XRP Ledger account (turns XRP on) |
   | `BITCOIN_ADDRESS` | already used by bookings; also turns on Bitcoin for the payments API |
   | `SOLANA_RPC_URL`, `SUI_RPC_URL`, `XRPL_RPC_URL`, `BITCOIN_API_URL` | optional: your own nodes or a paid RPC instead of the public ones |
   | `CRON_SECRET` | optional: lets Vercel Cron run the crypto sweep |
   | `BOOKINGS_SHEET_MIRROR` | optional: `1` keeps writing a copy of each booking to the Sheet's Bookings tab during the switch |

3. **Create the tables**. You can run this again safely:

   ```sh
   curl -X POST https://modevz.ca/api/platform/admin/migrate \
     -H "Authorization: Bearer $MO_PLATFORM_ADMIN_KEY"
   ```

4. **Copy the Google Sheet across**. This takes the "Ank Accounts" tab (with
   wallets), `ANK_ACCOUNTS`, the "Newsletter", "Bookings", "Clients", "Ledger", "Reserve Holdings",
   "Reserve Settings" and "MoCoin Pools" tabs. You can run it again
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
| `bookings` | Every booking from the booking pages: host, service, time, client, price, status, payment, Meet link, and the client's Mo ID account when they have one |
| `payments` | Every Stripe and PayPal payment, any project: amount, status, refunds, who paid |
| `payment_events` | What happened to each payment (webhooks, captures, callbacks) |
| `clients` | Client portfolios: which email can see which client, the Solana wallets to scan, preferred currency |
| `client_ledger` | Each client's transactions: date, type, token, quantity as entered, note |
| `reserve_holdings` | Strategic Reserve assets, in page order (each asset as in `src/data/reserveHoldings.json`) |
| `reserve_settings` | Reserve settings: "Holdings as of" |
| `reserve_pools` | MoCoin pools the reserve always tracks |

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
| `solana` | `usdc` (default) or `sol` | USD, CAD (quoted) | `SOLANA_PAY_ADDRESS` |
| `sui` | `sui` | USD, CAD (quoted) | `SUI_PAY_ADDRESS` |
| `xrp` | `xrp` | USD, CAD (quoted) | `XRP_PAY_ADDRESS` |
| `btc` | `btc` | USD, CAD (quoted) | `BITCOIN_ADDRESS` |

`GET /payments/methods` lists what's switched on, with the currencies each
takes.

```http
POST /payments
{
  "provider": "stripe" | "paypal" | "etransfer" | "bank" | "solana" | "sui" | "xrp" | "btc",
  "method": "card" | "ach" | "usdc" | "sol",   // Stripe: card (default) or ach; Solana: usdc (default) or sol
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

**Crypto.** `url` is `https://modevz.ca/pay/<id>`. That page shows the exact
amount at the live price (Coinbase, with Kraken as a fallback), the address,
a QR code and, for Solana and Bitcoin, an "Open in wallet" button. The price
holds for 30 minutes. Mo finds the payment on-chain by itself and the page
updates the moment it lands, so there's nothing for anyone to confirm. Each
chain's payment is matched to its order like this:

| Chain | Matched by | Counts once |
| --- | --- | --- |
| Solana | a Solana Pay reference key in the transfer | confirmed |
| XRP Ledger | a unique destination tag (the page says it's required) | validated (uses the delivered amount, so partial payments can't pass) |
| Sui | a unique amount (the last digits) | successful |
| Bitcoin | a unique amount in satoshis | 1 confirmation |

Underpaying (Solana, XRP) marks the payment `failed` so it can be sorted out.
One transaction never pays two payments. A payment with nothing received
after 24 hours becomes `canceled`. `payment.crypto` has the chain, coin,
amount, address, destination tag, quote expiry and transaction id.

Payments are checked whenever they're read (your `GET /payments/<id>`, or
the open pay page). To catch payments whose page was closed, run the sweep
every few minutes from any scheduler:

```sh
curl -X POST https://modevz.ca/api/platform/admin/payments/sweep \
  -H "Authorization: Bearer $MO_PLATFORM_ADMIN_KEY"
```

(or a Vercel Cron job on that path, with `CRON_SECRET` set).

```http
GET /payments/<id>
→ { "payment": { "id", "status", "provider", "method", "referenceCode", "crypto", "amount", "amountCents", "refundedCents",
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

## Client portfolios

Once ClickHouse is connected, `/vestmentz/mocoin/clients` reads clients and
their ledger from it instead of the Sheet's Clients and Ledger tabs, and you
edit them with the admin key instead of in the Sheet. Changes show on the
page within a minute.

```sh
A="Authorization: Bearer $MO_PLATFORM_ADMIN_KEY"

# Who can see which client (one row per username and email; saving the same
# pair again replaces it)
curl -H "$A" https://modevz.ca/api/platform/admin/clients
curl -X POST -H "$A" https://modevz.ca/api/platform/admin/clients \
  -d '{"username":"Alice","email":"alice@example.com","wallets":["<solana address>"],"currency":"CAD"}'
curl -X DELETE -H "$A" https://modevz.ca/api/platform/admin/clients \
  -d '{"username":"Alice","email":"alice@example.com"}'

# Ledger entries. Enter the quantity as a positive number: Deposit, Buy,
# Transfer In, In and Reward add; Withdrawal, Sell, Transfer Out, Out and Fee
# take away; Adjustment keeps its own sign. To correct an entry, remove it
# and add it again.
curl -H "$A" "https://modevz.ca/api/platform/admin/clients/ledger?username=Alice"
curl -X POST -H "$A" https://modevz.ca/api/platform/admin/clients/ledger \
  -d '{"username":"Alice","type":"Deposit","token":"MoCoin","quantity":1000,"date":"2027-01-05","note":"first buy"}'
curl -X DELETE -H "$A" https://modevz.ca/api/platform/admin/clients/ledger -d '{"id":"<entry id>"}'
```

## Strategic Reserve

Once ClickHouse is connected, `/vestmentz/mocoin` reads its holdings and
tracked pools from it instead of the Sheet's tabs, and you edit them with
the admin key. Until anything is imported it shows
`src/data/reserveHoldings.json`, as it does without a Sheet; your first edit
starts from that list, so it never shrinks to one asset. Changes show within
a minute.

```sh
A="Authorization: Bearer $MO_PLATFORM_ADMIN_KEY"

# Everything as stored
curl -H "$A" https://modevz.ca/api/platform/admin/reserve

# Add or replace an asset (by symbol; fields as in reserveHoldings.json;
# kind is market, cash, manual or onchain). Add "position" to reorder.
curl -X POST -H "$A" https://modevz.ca/api/platform/admin/reserve \
  -d '{"asset":{"symbol":"VFV","name":"Vanguard S&P 500","category":"Equity","kind":"market","targetAllocation":10,"quantity":25,"currency":"CAD"}}'

# Update the "Holdings as of" date (can go in the same call as an asset)
curl -X POST -H "$A" https://modevz.ca/api/platform/admin/reserve -d '{"holdingsAsOf":"2027-01-31"}'

# Remove an asset
curl -X DELETE -H "$A" https://modevz.ca/api/platform/admin/reserve -d '{"symbol":"VFV"}'

# Tracked pools
curl -X POST -H "$A" https://modevz.ca/api/platform/admin/reserve/pools -d '{"address":"<pool address>","note":"MoCoin/SOL"}'
curl -X DELETE -H "$A" https://modevz.ca/api/platform/admin/reserve/pools -d '{"address":"<pool address>"}'
```

### Year-end audit and the trade ledger

Every buy, sell, deposit and withdrawal of a reserve asset is kept in ClickHouse (`reserve_trades`), each with its broker/exchange reference and a link to the evidence (confirmation, statement or transaction). The audit reconciles each holding against those trades as of a date and lists what's missing.

The easy way is the admin page **modevz.ca/vestmentz/mocoin/audit** (enter `MO_PLATFORM_ADMIN_KEY`; it stays in that browser tab). It can add trades, import a CSV statement, sync every Hyperliquid fill, download everything as CSV, and save the audit as a permanent record (`reserve_audits`).

CSV columns (header row, any order): `date, symbol, side (buy/sell/deposit/withdraw), quantity, price, currency, fees, venue, reference, evidence_url, note`. Re-importing the same file never duplicates trades.

```bash
# Audit as of Dec 31 (add &format=csv to download)
curl -H "Authorization: Bearer $MO_PLATFORM_ADMIN_KEY" "https://modevz.ca/api/platform/admin/reserve/audit?asOf=2026-12-31"
# Save it as the year-end record
curl -X POST -H "Authorization: Bearer $MO_PLATFORM_ADMIN_KEY" -H "Content-Type: application/json" \
  -d '{"asOf":"2026-12-31"}' https://modevz.ca/api/platform/admin/reserve/audit
# Add a trade
curl -X POST -H "Authorization: Bearer $MO_PLATFORM_ADMIN_KEY" -H "Content-Type: application/json" \
  -d '{"trade":{"date":"2026-11-02","symbol":"SQQQ","side":"buy","quantity":4,"price":12.5,"venue":"Wealthsimple","reference":"WS-1001","evidenceUrl":"https://…"}}' \
  https://modevz.ca/api/platform/admin/reserve/trades
# Store every Hyperliquid fill
curl -X POST -H "Authorization: Bearer $MO_PLATFORM_ADMIN_KEY" -H "Content-Type: application/json" \
  -d '{"sync":"hyperliquid"}' https://modevz.ca/api/platform/admin/reserve/trades
```

An asset is **reconciled** when its trades add up to the holding, **no record** when it's held with no trades, **mismatch** when they differ, and **needs valuation** when it can't be valued (MoCoin and the LP until `TREASURY_WALLET_ADDRESS` is set; a manual asset with no dated value). The audit is **ready** when nothing is open and every trade has a reference or evidence link. Run `POST /api/platform/admin/migrate` once to create the two new tables.

## Security notes

- Sign-in challenges are signed with keys derived from `MO_AUTH_SECRET`, one
  per purpose, so a challenge can never be used as a session (on Mo or Blot).
  A session token is accepted only if it holds session fields and nothing
  else.
- Project keys and the admin key are compared in constant time and must be
  at least 24 characters.
- ClickHouse queries use server-side parameters (`{name:Type}`), never string
  building.
