import { Resend } from "resend";
import { confirmToken, type BitcoinQuote } from "@/lib/bitcoin";
import { formatUsd, type MoPassOrder, TIERS, SERVICE_FEE, periodLabel } from "@/lib/mopass";

// Emails for MoPass purchases made outside Stripe (PayPal subscriptions and
// Bitcoin purchases). Stripe subscriptions are tracked in Stripe itself.

const OWNER = "josh@modevz.ca";
const FROM = "MoPass <bookings@modevz.ca>";

const escapeHtml = (value: unknown) =>
  String(value ?? "").replace(/[&<>"']/g, (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[ch]!);

const resend = () => {
  if (!process.env.RESEND_API_KEY) throw new Error("RESEND_API_KEY is not set");
  return new Resend(process.env.RESEND_API_KEY);
};

const tierName = (tier: string) => TIERS.find((entry) => entry.key === tier)?.name || tier;

export function orderSummary(order: MoPassOrder) {
  return `MoPass ${tierName(order.tier)}: ${formatUsd(order.amount)} of MoCoin + ${formatUsd(SERVICE_FEE)} fee, ${periodLabel(order.interval, order.intervalCount)}`;
}

export async function notifyPayPalSubscription(order: MoPassOrder, subscriptionId: string, email: string) {
  await resend().emails.send({
    from: FROM,
    to: OWNER,
    subject: `New MoPass PayPal subscription (${tierName(order.tier)})`,
    html: `<h2>New MoPass subscription via PayPal</h2>
      <p>${escapeHtml(orderSummary(order))}</p>
      <p><strong>PayPal subscription:</strong> ${escapeHtml(subscriptionId)}</p>
      <p><strong>Subscriber:</strong> ${escapeHtml(email || "see PayPal")}</p>
      <p><strong>MoCoin wallet:</strong> ${escapeHtml(order.wallet || "not given")}</p>`,
  });
}

export async function sendMoPassBitcoinEmails(order: MoPassOrder, customer: { name: string; email: string }, quote: BitcoinQuote, origin: string) {
  const summary = orderSummary(order);
  const token = confirmToken({
    k: "mopass",
    email: customer.email,
    name: customer.name,
    tier: order.tier,
    usd: order.amount + SERVICE_FEE,
    btc: quote.btc,
    period: periodLabel(order.interval, order.intervalCount),
    ...(order.wallet ? { wallet: order.wallet } : {}),
  });
  const confirmUrl = `${origin}/api/payments/bitcoin?token=${encodeURIComponent(token)}`;

  await resend().emails.send({
    from: FROM,
    to: OWNER,
    replyTo: customer.email,
    subject: `MoPass Bitcoin payment to confirm: ${quote.btc} BTC`,
    html: `<h2>MoPass Bitcoin payment expected</h2>
      <p>${escapeHtml(summary)} (this period).</p>
      <p><strong>${escapeHtml(quote.btc)} BTC</strong> (US$${quote.usd} at US$${Math.round(quote.priceUsd).toLocaleString("en-US")}/BTC) to ${escapeHtml(quote.address)}.</p>
      <p>From ${escapeHtml(customer.name)} &lt;${escapeHtml(customer.email)}&gt;. MoCoin wallet: ${escapeHtml(order.wallet || "not given")}.</p>
      <p>When the exact amount arrives, <a href="${escapeHtml(confirmUrl)}">confirm the payment</a> to email the customer.</p>`,
  });

  await resend().emails.send({
    from: FROM,
    to: customer.email,
    replyTo: OWNER,
    subject: `Your MoPass purchase: send ${quote.btc} BTC`,
    html: `<h2>Your MoPass purchase</h2>
      <p>Thanks ${escapeHtml(customer.name)}. ${escapeHtml(summary)}.</p>
      <p>Send exactly <strong>${escapeHtml(quote.btc)} BTC</strong> to <code>${escapeHtml(quote.address)}</code> within the hour.</p>
      <p>Bitcoin can't be charged automatically, so this covers one period. Come back to the MoCoin page to buy again.</p>`,
  });
}

export async function sendMoPassBitcoinConfirmed(details: { email: string; name: string; tier: string; usd: number; btc: string; period: string }) {
  await resend().emails.send({
    from: FROM,
    to: details.email,
    replyTo: OWNER,
    subject: "MoPass payment received",
    html: `<h2>Payment received</h2>
      <p>Thanks ${escapeHtml(details.name)}. We received your ${escapeHtml(details.btc)} BTC for MoPass ${escapeHtml(tierName(details.tier))} (US$${details.usd}). Your MoCoin is on its way.</p>`,
  });
}
