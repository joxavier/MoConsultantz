import { NextResponse } from "next/server";
import { TIERS, validateOrder, type Interval } from "@/lib/mopass";
import { notifyPayPalSubscription } from "@/lib/mopassNotify";
import { getSubscription } from "@/lib/paypal";

const INTERVALS: Record<string, Interval> = { d: "day", w: "week", m: "month", y: "year" };

// MoPass with PayPal, step 2: the customer approved the subscription. Its
// details are read back from PayPal (never trusted from the browser) and the
// owner is emailed.
export async function POST(req: Request) {
  const body = await req.json().catch(() => null);
  const subscriptionId = typeof body?.subscriptionId === "string" ? body.subscriptionId.slice(0, 64) : "";
  if (!/^I-[A-Z0-9]+$/.test(subscriptionId)) return NextResponse.json({ error: "Missing subscription." }, { status: 400 });
  try {
    const subscription = await getSubscription(subscriptionId);
    if (!["ACTIVE", "APPROVED"].includes(subscription.status)) {
      return NextResponse.json({ error: "The PayPal subscription isn't active." }, { status: 402 });
    }
    const [tierIndex, amount, interval, count, wallet] = subscription.customId.split("|");
    const parsed = validateOrder({ tier: TIERS[Number(tierIndex)]?.key, amount: Number(amount), interval: INTERVALS[interval], intervalCount: Number(count), wallet: wallet || undefined });
    if ("error" in parsed) throw new Error(`Bad custom_id on ${subscriptionId}: ${subscription.customId}`);
    await notifyPayPalSubscription(parsed.order, subscriptionId, subscription.email).catch((error) => console.error("MoPass PayPal email failed:", error?.message || error));
    return NextResponse.json({ status: "active" });
  } catch (error: any) {
    console.error("MoPass PayPal approval failed:", error?.message || error);
    return NextResponse.json({ error: "We couldn't confirm the PayPal subscription. If you were charged, PayPal emailed you a receipt." }, { status: 502 });
  }
}
