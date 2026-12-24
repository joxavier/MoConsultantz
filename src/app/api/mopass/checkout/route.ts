import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { SESSION_COOKIE, clientIp, isWalletAddress, rateLimited, readSession } from "@/lib/moAuth";
import { CURRENCY, SERVICE_FEE, TIERS, formatUsd, periodLabel, toCents, validateOrder } from "@/lib/mopass";
import { getStripe, isStripeConfigured } from "@/lib/stripe";

// Creates an embedded Stripe Checkout session for a MoPass subscription: the
// customer's amount (at least $300) plus the $20 service fee, both billed
// every period they chose. The order is checked again here; the browser's
// numbers are never trusted.
export async function POST(req: Request) {
  if (!isStripeConfigured()) {
    return NextResponse.json({ error: "Checkout isn't available right now." }, { status: 503 });
  }
  if (rateLimited(`mopass:${clientIp(req)}`, 15, 10 * 60)) {
    return NextResponse.json({ error: "Too many checkout attempts. Try again in a few minutes." }, { status: 429 });
  }

  const result = validateOrder(await req.json().catch(() => null));
  if ("error" in result) return NextResponse.json({ error: result.error }, { status: 400 });
  const { tier, amount, interval, intervalCount } = result.order;

  // Where the MoCoin goes: the wallet entered, else the one signed in to Mo ID.
  const wallet = result.order.wallet ?? readSession(cookies().get(SESSION_COOKIE)?.value)?.w;
  if (wallet && !isWalletAddress(wallet)) {
    return NextResponse.json({ error: "That isn't a Solana wallet address." }, { status: 400 });
  }

  const tierName = TIERS.find((entry) => entry.key === tier)!.name;
  const period = periodLabel(interval, intervalCount);
  const recurring = { interval, interval_count: intervalCount };
  const metadata: Record<string, string> = {
    product: "MoPass",
    tier,
    amount_usd: amount.toFixed(2),
    service_fee_usd: SERVICE_FEE.toFixed(2),
    period,
    ...(wallet ? { solana_wallet: wallet } : {}),
  };

  // Back to the site the customer is on (modevz.ca, mocoin.modevz.ca, a
  // preview…), but never to a host a forged header names.
  const requestHost = (req.headers.get("host") || "").toLowerCase();
  const trusted = /^(?:[a-z0-9-]+\.)*(?:modevz\.ca|modevz\.com|moconsultantz\.com|vercel\.app)$|^localhost(?::\d+)?$/.test(requestHost);
  const host = trusted ? requestHost : "modevz.ca";
  const protocol = host.startsWith("localhost") ? "http" : "https";

  try {
    const session = await getStripe().checkout.sessions.create({
      ui_mode: "embedded",
      mode: "subscription",
      line_items: [
        {
          quantity: 1,
          price_data: {
            currency: CURRENCY,
            unit_amount: toCents(amount),
            recurring,
            product_data: {
              name: `MoPass ${tierName}: MoCoin recurring buy`,
              description: `${formatUsd(amount)} of MoCoin, ${period}.`,
            },
          },
        },
        {
          quantity: 1,
          price_data: {
            currency: CURRENCY,
            unit_amount: toCents(SERVICE_FEE),
            recurring,
            product_data: { name: "MoPass service fee", description: `${formatUsd(SERVICE_FEE)}, ${period}.` },
          },
        },
      ],
      metadata,
      subscription_data: { metadata },
      return_url: `${protocol}://${host}/vestmentz/mocoin/mopass?session_id={CHECKOUT_SESSION_ID}`,
    });
    return NextResponse.json({ clientSecret: session.client_secret });
  } catch (error: any) {
    console.error("MoPass checkout failed:", error?.message || error);
    return NextResponse.json({ error: "Checkout couldn't be started. Please try again." }, { status: 502 });
  }
}
