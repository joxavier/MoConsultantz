// Mo's ClickHouse schema, applied in order by POST /api/platform/admin/migrate.
// Every statement is idempotent (IF NOT EXISTS), so running it again is safe.
//
// Tables that change (accounts, identities, memberships, newsletter) are
// ReplacingMergeTree: an update is a new row with a later updated_at, and
// reads use FINAL to see the latest version. Events are plain append-only
// MergeTree with a retention TTL.

export const SCHEMA: string[] = [
  `CREATE TABLE IF NOT EXISTS accounts (
    account_id UUID,
    name String,
    email String,
    status LowCardinality(String) DEFAULT 'active',
    created_at DateTime64(3, 'UTC'),
    updated_at DateTime64(3, 'UTC')
  ) ENGINE = ReplacingMergeTree(updated_at)
  ORDER BY account_id`,

  // One row per sign-in method: an email or a wallet on a chain. A wallet or
  // email belongs to one account at a time.
  `CREATE TABLE IF NOT EXISTS identities (
    kind LowCardinality(String),
    value String,
    account_id UUID,
    removed UInt8 DEFAULT 0,
    verified_at DateTime64(3, 'UTC'),
    updated_at DateTime64(3, 'UTC')
  ) ENGINE = ReplacingMergeTree(updated_at)
  ORDER BY (kind, value)`,

  // Which projects (mo, ank, blot, metaparlour…) an account uses.
  `CREATE TABLE IF NOT EXISTS memberships (
    project LowCardinality(String),
    account_id UUID,
    role LowCardinality(String) DEFAULT 'member',
    removed UInt8 DEFAULT 0,
    joined_at DateTime64(3, 'UTC'),
    updated_at DateTime64(3, 'UTC')
  ) ENGINE = ReplacingMergeTree(updated_at)
  ORDER BY (project, account_id)`,

  // Sign-in activity. Emails and IPs are stored only as keyed hashes.
  `CREATE TABLE IF NOT EXISTS auth_events (
    ts DateTime64(3, 'UTC'),
    project LowCardinality(String),
    event LowCardinality(String),
    kind LowCardinality(String),
    identity_hash String,
    account_id Nullable(UUID),
    ip_hash String,
    ok UInt8
  ) ENGINE = MergeTree
  ORDER BY (project, ts)
  TTL toDateTime(ts) + INTERVAL 1 YEAR`,

  `CREATE TABLE IF NOT EXISTS newsletter (
    project LowCardinality(String),
    email String,
    source String,
    subscribed UInt8 DEFAULT 1,
    created_at DateTime64(3, 'UTC'),
    updated_at DateTime64(3, 'UTC')
  ) ENGINE = ReplacingMergeTree(updated_at)
  ORDER BY (project, email)`,

  // Every Stripe and PayPal payment, for any project: checkouts started
  // through the platform API, and Mo's own bookings and MoPass charges.
  // provider_ref is the checkout (Stripe Checkout Session, PayPal order, or a
  // Stripe invoice / PayPal sale for subscription charges); provider_payment
  // is the charge itself (Stripe PaymentIntent, PayPal capture), used to match
  // refunds. Amounts are in cents.
  `CREATE TABLE IF NOT EXISTS payments (
    payment_id String,
    project LowCardinality(String),
    kind LowCardinality(String),
    provider LowCardinality(String),
    method LowCardinality(String) DEFAULT '',
    provider_ref String,
    provider_payment String,
    status LowCardinality(String),
    amount_cents Int64,
    refunded_cents Int64 DEFAULT 0,
    currency LowCardinality(String),
    description String,
    reference String,
    account_id Nullable(UUID),
    email String,
    success_url String,
    cancel_url String,
    metadata String,
    quote String DEFAULT '',
    created_at DateTime64(3, 'UTC'),
    updated_at DateTime64(3, 'UTC')
  ) ENGINE = ReplacingMergeTree(updated_at)
  ORDER BY payment_id`,

  // Added with e-Transfer, bank deposit and ACH (for tables made before).
  `ALTER TABLE payments ADD COLUMN IF NOT EXISTS method LowCardinality(String) DEFAULT '' AFTER provider`,
  // Added with crypto payments: the quote the customer pays.
  `ALTER TABLE payments ADD COLUMN IF NOT EXISTS quote String DEFAULT '' AFTER metadata`,

  // What happened to each payment, in order (webhooks, captures, callbacks).
  `CREATE TABLE IF NOT EXISTS payment_events (
    ts DateTime64(3, 'UTC'),
    payment_id String,
    provider LowCardinality(String),
    event LowCardinality(String),
    detail String
  ) ENGINE = MergeTree
  ORDER BY (payment_id, ts)`,

  // Bookings from the site's booking pages (src/lib/bookingStore.ts), one row
  // per booking; each change is a new row, read with FINAL.
  `CREATE TABLE IF NOT EXISTS bookings (
    booking_id String,
    host LowCardinality(String),
    service String,
    start_at DateTime64(3, 'UTC'),
    end_at DateTime64(3, 'UTC'),
    name String,
    email String,
    phone String,
    notes String,
    price_usd Float64,
    status LowCardinality(String),
    payment_ref String,
    meet_link String,
    account_id Nullable(UUID),
    created_at DateTime64(3, 'UTC'),
    updated_at DateTime64(3, 'UTC')
  ) ENGINE = ReplacingMergeTree(updated_at)
  ORDER BY booking_id`,

  // Client portfolios (src/lib/clientStore.ts): who can see which client,
  // and the wallets to scan. One row per (client, email); a removed row is
  // kept with deleted = 1.
  `CREATE TABLE IF NOT EXISTS clients (
    username String,
    username_key String,
    email String,
    wallet_addresses Array(String),
    preferred_currency LowCardinality(String),
    account_id Nullable(UUID),
    deleted UInt8 DEFAULT 0,
    created_at DateTime64(3, 'UTC'),
    updated_at DateTime64(3, 'UTC')
  ) ENGINE = ReplacingMergeTree(updated_at)
  ORDER BY (username_key, email)`,

  // Client ledger: one row per transaction, quantity as entered (the type
  // decides the sign when balances are worked out). seq keeps entry order.
  `CREATE TABLE IF NOT EXISTS client_ledger (
    entry_id String,
    seq Int64,
    date String,
    username String,
    username_key String,
    type String,
    token String,
    quantity Float64,
    note String,
    deleted UInt8 DEFAULT 0,
    created_at DateTime64(3, 'UTC'),
    updated_at DateTime64(3, 'UTC')
  ) ENGINE = ReplacingMergeTree(updated_at)
  ORDER BY entry_id`,

  // Strategic Reserve (src/lib/reserveStore.ts): one row per asset, the asset
  // itself as JSON in the shape of src/data/reserveHoldings.json.
  `CREATE TABLE IF NOT EXISTS reserve_holdings (
    symbol String,
    position UInt32,
    asset String,
    deleted UInt8 DEFAULT 0,
    updated_at DateTime64(3, 'UTC')
  ) ENGINE = ReplacingMergeTree(updated_at)
  ORDER BY symbol`,

  // Reserve settings, key and value ("Holdings as of").
  `CREATE TABLE IF NOT EXISTS reserve_settings (
    key String,
    value String,
    updated_at DateTime64(3, 'UTC')
  ) ENGINE = ReplacingMergeTree(updated_at)
  ORDER BY key`,

  // Every buy and sell (and deposit or withdrawal) of a reserve asset: the
  // digital record the year-end audit reconciles holdings against
  // (src/lib/reserveTrades.ts). Hyperliquid fills are captured automatically.
  `CREATE TABLE IF NOT EXISTS reserve_trades (
    trade_id String,
    trade_date Date,
    symbol String,
    side LowCardinality(String),
    quantity Float64,
    price Float64,
    currency LowCardinality(String),
    fees Float64,
    venue String,
    reference String,
    evidence_url String,
    note String,
    source LowCardinality(String),
    deleted UInt8 DEFAULT 0,
    created_at DateTime64(3, 'UTC'),
    updated_at DateTime64(3, 'UTC')
  ) ENGINE = ReplacingMergeTree(updated_at)
  ORDER BY trade_id`,

  // Saved audits of the reserve (e.g. the Dec 31 year-end audit): the whole
  // report as JSON, kept as a permanent record.
  `CREATE TABLE IF NOT EXISTS reserve_audits (
    audit_id String,
    as_of Date,
    report String,
    created_at DateTime64(3, 'UTC')
  ) ENGINE = ReplacingMergeTree(created_at)
  ORDER BY audit_id`,

  // Pools the reserve always tracks (src/lib/trackedPools.ts).
  `CREATE TABLE IF NOT EXISTS reserve_pools (
    address String,
    note String,
    deleted UInt8 DEFAULT 0,
    updated_at DateTime64(3, 'UTC')
  ) ENGINE = ReplacingMergeTree(updated_at)
  ORDER BY address`,
];
