import { createHash, createHmac, randomBytes } from "crypto";
import { Resend } from "resend";
import { chInsert, chQuery, chTime, isClickHouseConfigured } from "@/lib/clickhouse";
import { captureOrder, createCheckoutOrder, isPayPalConfigured, paypal } from "@/lib/paypal";
import { findAccountId } from "@/lib/platform/identity";
import { keyForProject, webhookForProject } from "@/lib/platform/keys";
import { PROJECTS, type ProjectKey } from "@/lib/platform/projects";
import { getStripe, isStripeConfigured } from "@/lib/stripe";
import { signToken, verifyToken } from "@/lib/moAuth";
import { ASSETS, DEFAULT_ASSET, WATCH_HOURS, assetsFor, chainsAvailable, findChainPayment, isChain, quote as quoteChain, type Chain, type ChainAsset, type ChainQuote } from "@/lib/platform/chainPay";

// Mo's payment service: one ledger (the ClickHouse payments table) for every
// payment, whichever project took it: Stripe (card, or ACH bank debit),
// PayPal, Interac e-Transfer or bank deposit (confirmed by the owner), and
// crypto on Solana, Sui, the XRP Ledger and Bitcoin (found on-chain,
// src/lib/platform/chainPay.ts). Projects start a
// checkout through /api/platform/v1/payments; Mo's own bookings and MoPass
// charges are recorded here as they're confirmed. Webhooks from both
// providers (src/app/api/stripe/webhook, src/app/api/paypal/webhook) keep the
// statuses right even when the customer never comes back to the site.

export type PaymentProvider = "stripe" | "paypal" | "etransfer" | "bank" | Chain;
// How a Stripe payment is made: card (with wallets) or ACH bank debit.
// For crypto, the coin: sol, usdc, sui, xrp, btc.
export type PaymentMethod = "card" | "ach" | ChainAsset | "";
export const MANUAL_PROVIDERS: PaymentProvider[] = ["etransfer", "bank"];
export const isManual = (provider: PaymentProvider) => MANUAL_PROVIDERS.includes(provider);
export type PaymentStatus = "pending" | "paid" | "failed" | "canceled" | "refunded";
export type PaymentKind = "checkout" | "booking" | "mopass";

export type Payment = {
  payment_id: string;
  project: ProjectKey;
  kind: PaymentKind;
  provider: PaymentProvider;
  method: PaymentMethod;
  // Stripe Checkout Session / PayPal order; for e-Transfer and bank deposit,
  // the reference code the customer quotes (MO-XXXXXX).
  provider_ref: string;
  provider_payment: string;
  status: PaymentStatus;
  amount_cents: number;
  refunded_cents: number;
  currency: string;
  description: string;
  reference: string;
  account_id: string | null;
  email: string;
  success_url: string;
  cancel_url: string;
  metadata: string;
  // Crypto only: the quote (ChainQuote) the customer pays, as JSON.
  quote: string;
  created_at: string;
  updated_at: string;
};

export const CURRENCIES = ["usd", "cad"] as const;
export const MIN_CENTS = 50;
export const MAX_CENTS = 5_000_000; // $50,000

// e-Transfer: ETRANSFER_EMAIL, the address customers send to. Bank deposit:
// BANK_DEPOSIT_DETAILS, the account details shown to the customer (use \n for
// new lines). Owner confirmations go to PAYMENTS_INBOX.
const etransferEmail = () => (process.env.ETRANSFER_EMAIL || "").trim();
const bankDetails = () => (process.env.BANK_DEPOSIT_DETAILS || "").replace(/\\n/g, "\n").trim();
const paymentsInbox = () => process.env.PAYMENTS_INBOX || "josh@modevz.ca";

export const providersAvailable = (): PaymentProvider[] => [
  ...(isStripeConfigured() ? (["stripe"] as const) : []),
  ...(isPayPalConfigured() ? (["paypal"] as const) : []),
  ...(etransferEmail() ? (["etransfer"] as const) : []),
  ...(bankDetails() ? (["bank"] as const) : []),
  ...chainsAvailable(),
].filter((provider) => !isManual(provider) || Boolean(process.env.RESEND_API_KEY));
export const isPaymentsConfigured = () => isClickHouseConfigured() && providersAvailable().length > 0;

// Which currencies each provider takes.
export function currenciesFor(provider: PaymentProvider, method: PaymentMethod): readonly string[] {
  // Crypto is quoted from either currency.
  if (provider === "etransfer") return ["cad"];
  if (provider === "stripe" && method === "ach") return ["usd"];
  return CURRENCIES;
}

// What the customer is told on the pay page for e-Transfer and bank deposit.
export function manualInstructions(payment: Payment) {
  if (payment.provider === "etransfer") {
    return { title: "Interac e-Transfer", lines: [`Send an Interac e-Transfer to ${etransferEmail()}.`, `Put ${payment.provider_ref} in the message.`] };
  }
  return { title: "Bank deposit", lines: [...bankDetails().split("\n"), `Use ${payment.provider_ref} as the reference.`] };
}

// Which status changes are allowed. Anything else (a late "pending", a
// second "paid") is ignored, so webhooks and return pages can race safely.
const NEXT: Record<PaymentStatus, PaymentStatus[]> = {
  pending: ["paid", "failed", "canceled"],
  failed: ["paid"],
  canceled: ["paid"],
  paid: ["refunded"],
  refunded: [],
};

const newPaymentId = () => `pay_${randomBytes(12).toString("hex")}`;
// Payments recorded from a provider (bookings, MoPass) get an id derived from
// the provider's own reference, so recording one twice changes nothing.
const externalPaymentId = (provider: string, ref: string) => `pay_${createHash("sha256").update(`${provider}:${ref}`).digest("hex").slice(0, 24)}`;

const SELECT = "SELECT * FROM payments FINAL";

const toPayment = (row: any): Payment => ({ ...row, method: row.method ?? "", quote: row.quote ?? "", amount_cents: Number(row.amount_cents), refunded_cents: Number(row.refunded_cents) });

export async function getPayment(paymentId: string) {
  const rows = await chQuery(`${SELECT} WHERE payment_id = {id:String} LIMIT 1`, { id: paymentId });
  return rows[0] ? toPayment(rows[0]) : null;
}

export async function findPayment(provider: PaymentProvider, field: "provider_ref" | "provider_payment", value: string) {
  if (!value) return null;
  const rows = await chQuery(`${SELECT} WHERE provider = {provider:String} AND ${field} = {value:String} LIMIT 1`, { provider, value });
  return rows[0] ? toPayment(rows[0]) : null;
}

export async function listPayments(filter: { project: ProjectKey; accountId?: string; reference?: string; limit?: number }) {
  const rows = await chQuery(
    `${SELECT} WHERE project = {project:String}${filter.accountId ? " AND account_id = {account:UUID}" : ""}${filter.reference ? " AND reference = {reference:String}" : ""} ORDER BY created_at DESC LIMIT {limit:UInt32}`,
    { project: filter.project, account: filter.accountId, reference: filter.reference, limit: Math.min(filter.limit ?? 50, 200) },
  );
  return rows.map(toPayment);
}

async function logEvent(payment: Pick<Payment, "payment_id" | "provider">, event: string, detail: Record<string, unknown> = {}) {
  await chInsert("payment_events", [{ ts: chTime(), payment_id: payment.payment_id, provider: payment.provider, event, detail: JSON.stringify(detail).slice(0, 4000) }]).catch((error) =>
    console.error("[payments] event log failed:", error?.message || error),
  );
}

async function write(payment: Payment) {
  await chInsert("payments", [{ ...payment, updated_at: chTime() }]);
}

// Applies a change. Returns the payment as it now is. A status change that
// isn't allowed is ignored (the other fields still update).
export async function updatePayment(payment: Payment, changes: Partial<Pick<Payment, "status" | "provider_ref" | "provider_payment" | "refunded_cents" | "email">>, event: string, detail: Record<string, unknown> = {}) {
  const statusChange = changes.status && changes.status !== payment.status && NEXT[payment.status].includes(changes.status) ? changes.status : undefined;
  const next: Payment = { ...payment, ...changes, status: statusChange ?? payment.status };
  const changed = (Object.keys(changes) as (keyof typeof changes)[]).some((key) => (key === "status" ? Boolean(statusChange) : next[key] !== payment[key]));
  if (!changed) return payment;
  await write(next);
  await logEvent(next, event, { ...detail, ...(statusChange ? { from: payment.status, to: statusChange } : {}) });
  if (statusChange) await notifyProject(next);
  return next;
}

// ---------- what projects see ----------

export const publicPayment = (payment: Payment) => ({
  id: payment.payment_id,
  status: payment.status,
  provider: payment.provider,
  method: payment.method || null,
  // The code an e-Transfer or bank deposit must quote.
  referenceCode: isManual(payment.provider) ? payment.provider_ref : null,
  crypto: cryptoDetails(payment),
  amount: payment.amount_cents / 100,
  amountCents: payment.amount_cents,
  refundedCents: payment.refunded_cents,
  currency: payment.currency,
  description: payment.description,
  reference: payment.reference || null,
  accountId: payment.account_id,
  email: payment.email || null,
  metadata: safeJson(payment.metadata),
  createdAt: payment.created_at,
  updatedAt: payment.updated_at,
});

const safeJson = (value: string) => {
  try {
    return value ? JSON.parse(value) : {};
  } catch {
    return {};
  }
};

// Tells the project (MO_PLATFORM_WEBHOOKS) that a payment changed status.
// Signed like Stripe's: X-Mo-Signature: t=<unix time>,v1=<hex HMAC-SHA256 of
// "<t>.<body>" with the project's key>. Best effort: projects can always
// read the payment back with GET /api/platform/v1/payments/<id>.
export async function notifyProject(payment: Payment) {
  if (payment.project === "mo") return;
  const url = webhookForProject(payment.project);
  const key = keyForProject(payment.project);
  if (!url || !key) return;
  const body = JSON.stringify({ type: `payment.${payment.status}`, payment: publicPayment(payment) });
  const t = Math.floor(Date.now() / 1000);
  const signature = createHmac("sha256", key).update(`${t}.${body}`).digest("hex");
  try {
    const response = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json", "X-Mo-Signature": `t=${t},v1=${signature}` },
      body,
      signal: AbortSignal.timeout(5000),
    });
    await logEvent(payment, "callback", { status: response.status });
  } catch (error: any) {
    await logEvent(payment, "callback_failed", { error: String(error?.message || error).slice(0, 200) });
  }
}

// ---------- starting a checkout ----------

export type CheckoutInput = {
  project: ProjectKey;
  provider: PaymentProvider;
  method?: PaymentMethod;
  amountCents: number;
  currency: (typeof CURRENCIES)[number];
  description: string;
  reference?: string;
  email?: string;
  accountId?: string;
  successUrl: string;
  cancelUrl: string;
  metadata?: Record<string, string>;
  // Mo's own origin, for PayPal's return route.
  origin: string;
};

const withParams = (url: string, params: Record<string, string>) => {
  const target = new URL(url);
  for (const [key, value] of Object.entries(params)) target.searchParams.set(key, value);
  return target.toString();
};

export async function startCheckout(input: CheckoutInput): Promise<{ payment: Payment; url: string }> {
  const accountId = input.accountId ?? (input.email ? (await findAccountId({ kind: "email", value: input.email }).catch(() => null)) ?? undefined : undefined);
  const time = chTime();
  const payment: Payment = {
    payment_id: newPaymentId(),
    project: input.project,
    kind: "checkout",
    provider: input.provider,
    method: input.provider === "stripe" ? (input.method === "ach" ? "ach" : "card") : "",
    provider_ref: "",
    provider_payment: "",
    status: "pending",
    amount_cents: input.amountCents,
    refunded_cents: 0,
    currency: input.currency,
    description: input.description,
    reference: input.reference ?? "",
    account_id: accountId ?? null,
    email: input.email ?? "",
    success_url: input.successUrl,
    cancel_url: input.cancelUrl,
    metadata: JSON.stringify(input.metadata ?? {}),
    quote: "",
    created_at: time,
    updated_at: time,
  };
  const brand = PROJECTS[input.project].name;
  const back = { payment: payment.payment_id };

  if (isChain(input.provider)) {
    const asset = (input.method && ASSETS[input.method as ChainAsset]?.chain === input.provider ? input.method : DEFAULT_ASSET[input.provider]) as ChainAsset;
    const chain = input.provider;
    const q = await quoteChain(asset, input.amountCents, input.currency, async (field, value) => {
      const rows = await chQuery<{ c: number }>("SELECT count() AS c FROM payments FINAL WHERE provider = {chain:String} AND status = 'pending' AND provider_ref = {ref:String}", { chain, ref: `${field}:${value}` });
      return Number(rows[0]?.c ?? 0) > 0;
    });
    payment.method = asset;
    payment.quote = JSON.stringify(q);
    payment.provider_ref = chainRef(q);
    await write(payment);
    await logEvent(payment, "created", { amount: input.amountCents, currency: input.currency, coin: `${q.amount} ${ASSETS[asset].symbol}`, price: q.price });
    return { payment, url: `${input.origin}/pay/${payment.payment_id}` };
  }

  if (isManual(input.provider)) {
    payment.provider_ref = referenceCode(payment.payment_id);
    await write(payment);
    await logEvent(payment, "created", { amount: input.amountCents, currency: input.currency });
    await sendManualPaymentEmails(payment, input.origin);
    return { payment, url: `${input.origin}/pay/${payment.payment_id}` };
  }

  if (input.provider === "stripe") {
    const metadata = { kind: "platform", payment_id: payment.payment_id, project: input.project, ...(input.reference ? { reference: input.reference.slice(0, 450) } : {}) };
    const session = await getStripe().checkout.sessions.create({
      mode: "payment",
      // ACH: a US bank debit. It settles in a few days; Stripe's
      // async_payment_succeeded / _failed webhooks finish it.
      ...(payment.method === "ach" ? { payment_method_types: ["us_bank_account" as const] } : {}),
      line_items: [{ quantity: 1, price_data: { currency: input.currency, unit_amount: input.amountCents, product_data: { name: input.description.slice(0, 250) || brand } } }],
      ...(input.email ? { customer_email: input.email } : {}),
      client_reference_id: payment.payment_id,
      metadata,
      payment_intent_data: { metadata, description: `${brand}: ${input.description}`.slice(0, 1000) },
      success_url: withParams(input.successUrl, back),
      cancel_url: withParams(input.cancelUrl, { ...back, status: "canceled" }),
    });
    payment.provider_ref = session.id;
    await write(payment);
    await logEvent(payment, "created", { amount: input.amountCents, currency: input.currency });
    return { payment, url: session.url! };
  }

  const order = await createCheckoutOrder({
    amountCents: input.amountCents,
    currency: input.currency,
    description: input.description || brand,
    customId: payment.payment_id,
    brand,
    returnUrl: `${input.origin}/api/payments/paypal/return?payment=${payment.payment_id}`,
    cancelUrl: withParams(input.cancelUrl, { ...back, status: "canceled" }),
  });
  payment.provider_ref = order.id;
  await write(payment);
  await logEvent(payment, "created", { amount: input.amountCents, currency: input.currency });
  return { payment, url: order.approveUrl };
}

// ---------- confirming ----------

// PayPal: capture the approved order and check it paid this payment in full.
export async function capturePayPalPayment(payment: Payment) {
  if (payment.provider !== "paypal" || payment.status !== "pending") return payment;
  const capture = await captureOrder(payment.provider_ref);
  const paidCents = Math.round(capture.amountUsd * 100);
  if (!capture.completed || capture.customId !== payment.payment_id || capture.currency?.toLowerCase() !== payment.currency || paidCents < payment.amount_cents) {
    await logEvent(payment, "capture_mismatch", { completed: capture.completed, customId: capture.customId, currency: capture.currency, paidCents });
    // Money was taken but not the right amount: fail it so it's looked at
    // (and refunded) rather than captured again on every read.
    return capture.completed ? updatePayment(payment, { status: "failed", provider_payment: capture.captureId }, "paypal_underpaid", { paidCents }) : payment;
  }
  return updatePayment(payment, { status: "paid", provider_payment: capture.captureId, email: payment.email || capture.email }, "paypal_captured", { capture: capture.captureId });
}

// Stripe: read the Checkout Session back.
async function refreshStripe(payment: Payment) {
  const session = await getStripe().checkout.sessions.retrieve(payment.provider_ref);
  const intent = typeof session.payment_intent === "string" ? session.payment_intent : session.payment_intent?.id || "";
  if (session.payment_status === "paid" && (session.amount_total ?? 0) >= payment.amount_cents && session.currency === payment.currency) {
    return updatePayment(payment, { status: "paid", provider_payment: intent, email: payment.email || session.customer_details?.email || "" }, "stripe_paid", { session: session.id });
  }
  if (session.status === "expired") return updatePayment(payment, { status: "canceled" }, "stripe_expired");
  return payment;
}

// The payment as it stands, asking the provider when it's still pending (so
// a project reading it right after the customer returns sees "paid" even if
// the webhook hasn't arrived yet).
export async function refreshPayment(payment: Payment) {
  if (payment.status !== "pending" || !payment.provider_ref || isManual(payment.provider)) return payment;
  if (isChain(payment.provider)) return refreshChain(payment);
  try {
    if (payment.provider === "stripe") return await refreshStripe(payment);
    const order = await paypal(`/v2/checkout/orders/${encodeURIComponent(payment.provider_ref)}`);
    if (order.status === "APPROVED" || order.status === "COMPLETED") return await capturePayPalPayment(payment);
  } catch (error: any) {
    console.error("[payments] refresh failed:", error?.message || error);
  }
  return payment;
}

// ---------- recording Mo's own payments ----------

// A booking or MoPass charge confirmed by Stripe or PayPal. Never throws: a
// ledger problem must not stop a booking from being confirmed.
export async function recordProviderPayment(input: {
  provider: PaymentProvider;
  ref: string;
  providerPayment?: string;
  kind: PaymentKind;
  amountCents: number;
  currency: string;
  description: string;
  reference?: string;
  email?: string;
  metadata?: Record<string, string>;
}) {
  if (!isClickHouseConfigured() || !input.ref) return null;
  try {
    const id = externalPaymentId(input.provider, input.ref);
    const existing = await getPayment(id);
    if (existing) return existing;
    const accountId = input.email ? await findAccountId({ kind: "email", value: input.email }).catch(() => null) : null;
    const time = chTime();
    const payment: Payment = {
      payment_id: id,
      project: "mo",
      kind: input.kind,
      provider: input.provider,
      method: input.provider === "stripe" ? "card" : "",
      quote: "",
      provider_ref: input.ref,
      provider_payment: input.providerPayment ?? "",
      status: "paid",
      amount_cents: input.amountCents,
      refunded_cents: 0,
      currency: input.currency.toLowerCase(),
      description: input.description,
      reference: input.reference ?? "",
      account_id: accountId,
      email: input.email ?? "",
      success_url: "",
      cancel_url: "",
      metadata: JSON.stringify(input.metadata ?? {}),
      created_at: time,
      updated_at: time,
    };
    await write(payment);
    await logEvent(payment, "recorded", { kind: input.kind });
    return payment;
  } catch (error: any) {
    console.error("[payments] recording failed:", error?.message || error);
    return null;
  }
}

// A refund reported by a provider webhook, matched by the charge id.
export async function recordRefund(provider: PaymentProvider, providerPayment: string, refundedCents: number, full: boolean) {
  if (!isClickHouseConfigured()) return null;
  const payment = await findPayment(provider, "provider_payment", providerPayment);
  if (!payment) return null;
  return updatePayment(payment, { refunded_cents: Math.max(payment.refunded_cents, refundedCents), ...(full ? { status: "refunded" as const } : {}) }, `${provider}_refund`, { refundedCents });
}

// ---------- e-Transfer and bank deposit ----------

// A short code for the customer to quote, from the payment id: MO- and six
// characters that can't be confused (no 0/O, 1/I/L).
const CODE_ALPHABET = "23456789ABCDEFGHJKMNPQRSTUVWXYZ";
export function referenceCode(paymentId: string) {
  const bytes = createHash("sha256").update(paymentId).digest();
  return `MO-${Array.from(bytes.subarray(0, 6), (byte) => CODE_ALPHABET[byte % CODE_ALPHABET.length]).join("")}`;
}

// The owner's confirm link for a manual payment, valid 30 days. Its own
// signing key, so it can't be swapped for any other Mo token.
export const manualConfirmToken = (paymentId: string) => signToken({ p: paymentId, x: Math.floor(Date.now() / 1000) + 30 * 86_400 }, "payment-confirm");
export const readManualConfirmToken = (token: string | null) => verifyToken<{ p: string; x: number }>(token || undefined, "payment-confirm");

const escapeHtml = (value: unknown) => String(value ?? "").replace(/[&<>"']/g, (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[ch]!);
export const formatAmount = (payment: Pick<Payment, "amount_cents" | "currency">) =>
  `${payment.currency.toUpperCase()} $${(payment.amount_cents / 100).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

// Tells the owner a payment is on its way (with the confirm link), and the
// customer how to pay (when they gave an email). The pay page shows the same.
async function sendManualPaymentEmails(payment: Payment, origin: string) {
  const resend = new Resend(process.env.RESEND_API_KEY);
  const { title, lines } = manualInstructions(payment);
  const brand = PROJECTS[payment.project].name;
  const confirmUrl = `${origin}/api/payments/manual?token=${encodeURIComponent(manualConfirmToken(payment.payment_id))}`;
  const owner = await resend.emails.send({
    from: "Payments <bookings@modevz.ca>",
    to: paymentsInbox(),
    ...(payment.email ? { replyTo: payment.email } : {}),
    subject: `${title} to confirm: ${formatAmount(payment)}, ${payment.provider_ref}`,
    html: `<h2>${escapeHtml(title)} expected</h2>
<p><strong>${escapeHtml(formatAmount(payment))}</strong> for ${escapeHtml(brand)}: ${escapeHtml(payment.description)}</p>
<p>Reference code: <strong>${escapeHtml(payment.provider_ref)}</strong>${payment.email ? `<br>From: ${escapeHtml(payment.email)}` : ""}${payment.reference ? `<br>Order: ${escapeHtml(payment.reference)}` : ""}</p>
<p><a href="${escapeHtml(confirmUrl)}">Confirm once the money has arrived</a> (or mark it as not received). The link lasts 30 days.</p>`,
  });
  if (owner.error) console.error("[payments] owner email failed:", owner.error);
  if (!payment.email) return;
  const customer = await resend.emails.send({
    from: PROJECTS[payment.project].emailFrom,
    to: payment.email,
    subject: `How to pay ${formatAmount(payment)} by ${title.toLowerCase().startsWith("interac") ? "Interac e-Transfer" : "bank deposit"}`,
    html: `<p>Thanks! To pay <strong>${escapeHtml(formatAmount(payment))}</strong> for ${escapeHtml(payment.description)}:</p>
<p>${lines.map(escapeHtml).join("<br>")}</p>
<p>You'll hear from us once it arrives. Payment page: <a href="${escapeHtml(`${origin}/pay/${payment.payment_id}`)}">${escapeHtml(`${origin}/pay/${payment.payment_id}`)}</a></p>`,
  });
  if (customer.error) console.error("[payments] customer email failed:", customer.error);
}

// The owner's answer from the confirm link.
export async function settleManualPayment(paymentId: string, outcome: "paid" | "canceled") {
  const payment = await getPayment(paymentId);
  if (!payment || !isManual(payment.provider)) return null;
  return updatePayment(payment, { status: outcome }, outcome === "paid" ? "owner_confirmed" : "owner_not_received");
}

// ---------- crypto ----------

// provider_ref for a crypto payment: what tells it apart on-chain.
const chainRef = (q: ChainQuote) => (q.chain === "solana" ? `ref:${q.reference}` : q.chain === "xrp" ? `tag:${q.destinationTag}` : `units:${q.units}`);

export const readQuote = (payment: Pick<Payment, "quote">): ChainQuote | null => {
  try {
    return payment.quote ? (JSON.parse(payment.quote) as ChainQuote) : null;
  } catch {
    return null;
  }
};

function cryptoDetails(payment: Payment) {
  const q = isChain(payment.provider) ? readQuote(payment) : null;
  if (!q) return null;
  return {
    chain: q.chain,
    coin: ASSETS[q.asset].symbol,
    amount: q.amount,
    address: q.address,
    destinationTag: q.destinationTag ?? null,
    priceAtQuote: q.price,
    quoteExpiresAt: q.expiresAt,
    transaction: payment.provider_payment || null,
  };
}

export { assetsFor };

// Chain lookups go to public nodes, so each payment is checked at most every
// 10 seconds per server instance however often it's read.
const lastChecked = new Map<string, number>();

async function refreshChain(payment: Payment) {
  const q = readQuote(payment);
  if (!q) return payment;
  const created = new Date(payment.created_at.endsWith("Z") ? payment.created_at : `${payment.created_at.replace(" ", "T")}Z`).getTime();
  const now = Date.now();
  if ((lastChecked.get(payment.payment_id) ?? 0) > now - 10_000) return payment;
  lastChecked.set(payment.payment_id, now);
  if (lastChecked.size > 5000) lastChecked.clear();
  try {
    const found = await findChainPayment(q, created);
    let alreadyUsed = false;
    if (found?.final) {
      // One transaction pays one payment.
      const other = await findPayment(payment.provider, "provider_payment", found.tx);
      if (other && other.payment_id !== payment.payment_id) {
        alreadyUsed = true;
        await logEvent(payment, "tx_already_used", { tx: found.tx, by: other.payment_id });
      } else if (found.receivedUnits < BigInt(q.units)) {
        return updatePayment(payment, { status: "failed", provider_payment: found.tx }, "chain_underpaid", { tx: found.tx, received: found.receivedUnits.toString(), expected: q.units });
      } else {
        return updatePayment(payment, { status: "paid", provider_payment: found.tx }, "chain_paid", { tx: found.tx, received: found.receivedUnits.toString() });
      }
    }
    // Nothing (of its own) arrived within the watch window. A transaction
    // still waiting for confirmation keeps it open.
    if ((!found || alreadyUsed) && now - created > WATCH_HOURS * 3_600_000) return updatePayment(payment, { status: "canceled" }, "chain_expired");
  } catch (error: any) {
    console.error(`[payments] ${payment.provider} lookup failed:`, error?.message || error);
  }
  return payment;
}

// Pending crypto payments from the last day, for the sweep route.
export async function pendingChainPayments(limit = 200) {
  const rows = await chQuery(
    `${SELECT} WHERE provider IN ('solana', 'sui', 'xrp', 'btc') AND status = 'pending' AND created_at > now64(3) - INTERVAL ${WATCH_HOURS + 1} HOUR ORDER BY created_at LIMIT {limit:UInt32}`,
    { limit },
  );
  return rows.map(toPayment);
}
