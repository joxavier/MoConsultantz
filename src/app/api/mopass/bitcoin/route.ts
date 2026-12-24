import { NextResponse } from "next/server";
import { isBitcoinConfigured, quoteBitcoin } from "@/lib/bitcoin";
import { clientIp, rateLimited } from "@/lib/moAuth";
import { SERVICE_FEE, validateOrder } from "@/lib/mopass";
import { orderSummary, sendMoPassBitcoinEmails } from "@/lib/mopassNotify";
import { siteOrigin } from "@/lib/siteOrigin";

// MoPass with Bitcoin: one period's purchase (amount + fee) as a BTC quote to
// the owner's address. Bitcoin can't auto-charge, so it isn't recurring.
export async function POST(req: Request) {
  if (!isBitcoinConfigured()) return NextResponse.json({ error: "Bitcoin payments aren't available right now." }, { status: 503 });
  if (rateLimited(`mopass-btc:${clientIp(req)}`, 10, 10 * 60)) {
    return NextResponse.json({ error: "Too many attempts. Try again in a few minutes." }, { status: 429 });
  }
  const body = await req.json().catch(() => null);
  const result = validateOrder(body);
  if ("error" in result) return NextResponse.json({ error: result.error }, { status: 400 });
  const name = typeof body?.name === "string" ? body.name.trim().slice(0, 120) : "";
  const email = typeof body?.email === "string" ? body.email.trim().slice(0, 200) : "";
  if (!name || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return NextResponse.json({ error: "Add your name and email so we can confirm your payment." }, { status: 400 });
  try {
    const quote = await quoteBitcoin(result.order.amount + SERVICE_FEE, orderSummary(result.order));
    await sendMoPassBitcoinEmails(result.order, { name, email }, quote, siteOrigin(req));
    return NextResponse.json({ status: "bitcoin", quote });
  } catch (error: any) {
    console.error("MoPass Bitcoin quote failed:", error?.message || error);
    return NextResponse.json({ error: "We couldn't price that in Bitcoin right now. Please try again." }, { status: 502 });
  }
}
