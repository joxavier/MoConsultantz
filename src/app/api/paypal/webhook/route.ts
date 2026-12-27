import { NextResponse } from "next/server";
import { verifyWebhook } from "@/lib/paypal";
import { capturePayPalPayment, findPayment, getPayment, recordProviderPayment, recordRefund, updatePayment } from "@/lib/platform/payments";

export const dynamic = "force-dynamic";

// PayPal webhook (PAYPAL_WEBHOOK_ID): keeps the payments ledger right when a
// customer never comes back from PayPal. In the PayPal app's settings, send
// these to https://modevz.ca/api/paypal/webhook:
//   CHECKOUT.ORDER.APPROVED, PAYMENT.CAPTURE.COMPLETED, PAYMENT.CAPTURE.DENIED,
//   PAYMENT.CAPTURE.REFUNDED, PAYMENT.SALE.COMPLETED (MoPass renewals).
export async function POST(req: Request) {
  const event = await req.json().catch(() => null);
  if (!event?.event_type) return NextResponse.json({ error: "Bad request" }, { status: 400 });
  let verified = false;
  try {
    verified = await verifyWebhook(req.headers, event);
  } catch (error: any) {
    console.error("[paypal] webhook verification failed:", error?.message || error);
    return NextResponse.json({ error: "Retry" }, { status: 500 });
  }
  if (!verified) return NextResponse.json({ error: "Invalid signature" }, { status: 400 });

  const resource = event.resource ?? {};
  try {
    switch (event.event_type) {
      // Approved but the customer didn't return: capture it here.
      case "CHECKOUT.ORDER.APPROVED": {
        const paymentId = resource.purchase_units?.[0]?.custom_id;
        const payment = typeof paymentId === "string" && paymentId.startsWith("pay_") ? await getPayment(paymentId) : null;
        if (payment && payment.provider_ref === resource.id) await capturePayPalPayment(payment);
        break;
      }
      case "PAYMENT.CAPTURE.COMPLETED":
      case "PAYMENT.CAPTURE.DENIED": {
        const orderId = resource.supplementary_data?.related_ids?.order_id;
        const payment = orderId ? await findPayment("paypal", "provider_ref", orderId) : null;
        const paidCents = Math.round(Number(resource.amount?.value ?? 0) * 100);
        const matches = String(resource.amount?.currency_code ?? "").toLowerCase() === payment?.currency && paidCents >= (payment?.amount_cents ?? Infinity);
        if (payment && (event.event_type === "PAYMENT.CAPTURE.DENIED" || matches)) {
          await updatePayment(
            payment,
            event.event_type === "PAYMENT.CAPTURE.COMPLETED" ? { status: "paid", provider_payment: resource.id } : { status: "failed" },
            `paypal_${event.event_type.toLowerCase()}`,
            { capture: resource.id },
          );
        }
        break;
      }
      case "PAYMENT.CAPTURE.REFUNDED": {
        // The refund's "up" link points at the capture it refunds.
        const captureId = (resource.links as { rel: string; href: string }[] | undefined)?.find((link) => link.rel === "up")?.href.split("/").pop();
        if (captureId) {
          const payment = await findPayment("paypal", "provider_payment", captureId);
          const refunded = Math.round(Number(resource.seller_payable_breakdown?.total_refunded_amount?.value ?? resource.amount?.value ?? 0) * 100);
          if (payment) await recordRefund("paypal", captureId, refunded, refunded >= payment.amount_cents);
        }
        break;
      }
      // A MoPass subscription charge.
      case "PAYMENT.SALE.COMPLETED": {
        if (resource.billing_agreement_id) {
          await recordProviderPayment({
            provider: "paypal",
            ref: resource.id,
            providerPayment: resource.id,
            kind: "mopass",
            amountCents: Math.round(Number(resource.amount?.total ?? 0) * 100),
            currency: String(resource.amount?.currency ?? "USD"),
            description: "MoPass subscription charge",
            reference: resource.billing_agreement_id,
            metadata: { subscription: resource.billing_agreement_id },
          });
        }
        break;
      }
    }
  } catch (error: any) {
    console.error(`[paypal] webhook ${event.event_type} failed:`, error?.message || error);
    return NextResponse.json({ error: "Retry" }, { status: 500 });
  }
  return NextResponse.json({ received: true });
}
