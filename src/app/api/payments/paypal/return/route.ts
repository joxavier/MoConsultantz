import { NextRequest, NextResponse } from "next/server";
import { capturePayPalPayment, getPayment } from "@/lib/platform/payments";

export const dynamic = "force-dynamic";

// PayPal sends the customer here after they approve a platform checkout. The
// order is captured, then they go on to the project's success page (or its
// cancel page if the payment didn't go through), with ?payment=<id>&status=.
export async function GET(req: NextRequest) {
  const paymentId = req.nextUrl.searchParams.get("payment") || "";
  const payment = /^pay_[0-9a-f]{24}$/.test(paymentId) ? await getPayment(paymentId).catch(() => null) : null;
  if (!payment || payment.provider !== "paypal") return NextResponse.redirect(new URL("/", req.nextUrl.origin));
  // PayPal adds ?token=<order id>; it must be this payment's order.
  const token = req.nextUrl.searchParams.get("token");
  let result = payment;
  if (!token || token === payment.provider_ref) {
    result = await capturePayPalPayment(payment).catch((error) => {
      console.error("[payments] PayPal capture failed:", error?.message || error);
      return payment;
    });
  }
  const paid = result.status === "paid";
  const target = new URL(paid ? result.success_url : result.cancel_url);
  target.searchParams.set("payment", result.payment_id);
  target.searchParams.set("status", paid ? "paid" : "failed");
  return NextResponse.redirect(target, 303);
}
