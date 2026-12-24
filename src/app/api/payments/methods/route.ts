import { NextResponse } from "next/server";
import { isBitcoinConfigured } from "@/lib/bitcoin";
import { PAYPAL_CLIENT_ID, isPayPalConfigured } from "@/lib/paypal";
import { isStripeConfigured } from "@/lib/stripe";

export const dynamic = "force-dynamic";

// Which payment methods are switched on, so forms only offer working ones.
export function GET() {
  return NextResponse.json({
    card: isStripeConfigured(),
    paypal: isPayPalConfigured() ? { clientId: PAYPAL_CLIENT_ID } : false,
    bitcoin: isBitcoinConfigured(),
  });
}
