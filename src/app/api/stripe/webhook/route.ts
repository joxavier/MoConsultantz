import { NextResponse } from "next/server";
import type Stripe from "stripe";
import { finalizePaidBooking } from "@/lib/bookingFlow";
import { getPayment, recordProviderPayment, recordRefund, refreshPayment, updatePayment } from "@/lib/platform/payments";
import { getStripe } from "@/lib/stripe";

// Stripe webhook (STRIPE_WEBHOOK_SECRET): confirms paid bookings even if the
// customer closes the page before returning, and keeps the payments ledger
// (src/lib/platform/payments.ts) right. In the Stripe dashboard, send these
// to https://modevz.ca/api/stripe/webhook:
//   checkout.session.completed, checkout.session.async_payment_succeeded,
//   checkout.session.async_payment_failed, checkout.session.expired,
//   invoice.paid (MoPass charges), charge.refunded.
export async function POST(req: Request) {
  const secret = process.env.STRIPE_WEBHOOK_SECRET;
  const signature = req.headers.get("stripe-signature");
  if (!secret || !signature) return NextResponse.json({ error: "Not configured" }, { status: 400 });

  let event: Stripe.Event;
  try {
    event = getStripe().webhooks.constructEvent(await req.text(), signature, secret);
  } catch {
    return NextResponse.json({ error: "Invalid signature" }, { status: 400 });
  }

  try {
    switch (event.type) {
      case "checkout.session.completed":
      case "checkout.session.async_payment_succeeded":
      case "checkout.session.async_payment_failed":
      case "checkout.session.expired": {
        const session = event.data.object;
        if (session.metadata?.kind === "booking" && event.type !== "checkout.session.expired" && event.type !== "checkout.session.async_payment_failed") {
          await finalizePaidBooking(session.id);
        } else if (session.metadata?.kind === "platform" && session.metadata.payment_id) {
          const payment = await getPayment(session.metadata.payment_id);
          if (payment && payment.provider_ref === session.id) {
            if (event.type === "checkout.session.async_payment_failed") await updatePayment(payment, { status: "failed" }, "stripe_async_failed");
            else await refreshPayment(payment);
          }
        }
        break;
      }
      // MoPass subscriptions bill through invoices.
      case "invoice.paid": {
        const invoice = event.data.object as Stripe.Invoice & { subscription?: string | { id: string } | null; payment_intent?: string | { id: string } | null };
        const subscription = typeof invoice.subscription === "string" ? invoice.subscription : invoice.subscription?.id;
        if (subscription && invoice.id) {
          await recordProviderPayment({
            provider: "stripe",
            ref: invoice.id,
            providerPayment: typeof invoice.payment_intent === "string" ? invoice.payment_intent : invoice.payment_intent?.id,
            kind: "mopass",
            amountCents: invoice.amount_paid,
            currency: invoice.currency,
            description: "MoPass subscription charge",
            reference: subscription,
            email: invoice.customer_email ?? undefined,
            metadata: { subscription },
          });
        }
        break;
      }
      case "charge.refunded": {
        const charge = event.data.object;
        const intent = typeof charge.payment_intent === "string" ? charge.payment_intent : charge.payment_intent?.id;
        if (intent) await recordRefund("stripe", intent, charge.amount_refunded, charge.refunded);
        break;
      }
    }
  } catch (error: any) {
    console.error(`Stripe webhook ${event.type} failed:`, error?.message || error);
    return NextResponse.json({ error: "Retry" }, { status: 500 });
  }
  return NextResponse.json({ received: true });
}
