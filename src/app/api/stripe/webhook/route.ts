import { NextResponse } from "next/server";
import { finalizePaidBooking } from "@/lib/bookingFlow";
import { getStripe } from "@/lib/stripe";

// Stripe webhook (STRIPE_WEBHOOK_SECRET): confirms paid bookings even if the
// customer closes the page before returning. In the Stripe dashboard, send
// checkout.session.completed to https://modevz.ca/api/stripe/webhook.
export async function POST(req: Request) {
  const secret = process.env.STRIPE_WEBHOOK_SECRET;
  const signature = req.headers.get("stripe-signature");
  if (!secret || !signature) return NextResponse.json({ error: "Not configured" }, { status: 400 });

  let event;
  try {
    event = getStripe().webhooks.constructEvent(await req.text(), signature, secret);
  } catch {
    return NextResponse.json({ error: "Invalid signature" }, { status: 400 });
  }

  if (event.type === "checkout.session.completed" || event.type === "checkout.session.async_payment_succeeded") {
    const session = event.data.object as { id: string; metadata?: Record<string, string> | null };
    if (session.metadata?.kind === "booking") {
      try {
        await finalizePaidBooking(session.id);
      } catch (error: any) {
        console.error("Webhook booking confirmation failed:", error?.message || error);
        return NextResponse.json({ error: "Retry" }, { status: 500 });
      }
    }
  }
  return NextResponse.json({ received: true });
}
