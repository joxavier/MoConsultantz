import { NextResponse } from "next/server";
import { clientIp, rateLimited } from "@/lib/moAuth";
import { SERVICE_FEE, TIERS, validateOrder } from "@/lib/mopass";
import { orderSummary } from "@/lib/mopassNotify";
import { PAYPAL_MAX_COUNT, createSubscriptionPlan, isPayPalConfigured } from "@/lib/paypal";

// MoPass with PayPal, step 1: a PayPal plan priced at this customer's amount
// plus the service fee, on their period. The PayPal button then subscribes to
// it, carrying the order in custom_id.
export async function POST(req: Request) {
  if (!isPayPalConfigured()) return NextResponse.json({ error: "PayPal isn't available right now." }, { status: 503 });
  if (rateLimited(`mopass-paypal:${clientIp(req)}`, 15, 10 * 60)) {
    return NextResponse.json({ error: "Too many attempts. Try again in a few minutes." }, { status: 429 });
  }
  const result = validateOrder(await req.json().catch(() => null));
  if ("error" in result) return NextResponse.json({ error: result.error }, { status: 400 });
  const order = result.order;
  if (order.intervalCount > PAYPAL_MAX_COUNT[order.interval]) {
    const max = PAYPAL_MAX_COUNT[order.interval];
    const longest = max === 1 ? order.interval : `${max} ${order.interval}s`;
    return NextResponse.json({ error: `PayPal bills at most every ${longest}. Choose a shorter period or pay by card.` }, { status: 400 });
  }
  try {
    const planId = await createSubscriptionPlan({ name: orderSummary(order), amountUsd: order.amount + SERVICE_FEE, interval: order.interval, count: order.intervalCount });
    // Compact order for custom_id (PayPal allows 127 characters).
    const customId = [TIERS.findIndex((t) => t.key === order.tier), order.amount.toFixed(2), order.interval[0], order.intervalCount, order.wallet || ""].join("|");
    return NextResponse.json({ planId, customId });
  } catch (error: any) {
    console.error("MoPass PayPal plan failed:", error?.message || error);
    return NextResponse.json({ error: "PayPal checkout couldn't be started. Please try again." }, { status: 502 });
  }
}
