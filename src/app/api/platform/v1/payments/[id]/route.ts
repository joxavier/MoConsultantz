import { apiError, apiOk, authorize } from "@/lib/platform/api";
import { getPayment, publicPayment, refreshPayment } from "@/lib/platform/payments";

export const dynamic = "force-dynamic";

// One of this project's payments. A pending one is checked with Stripe or
// PayPal first, so it's current the moment the customer returns.
export async function GET(req: Request, { params }: { params: { id: string } }) {
  const auth = authorize(req);
  if ("response" in auth) return auth.response;
  const payment = /^pay_[0-9a-f]{24}$/.test(params.id) ? await getPayment(params.id) : null;
  if (!payment || payment.project !== auth.project) return apiError("Not found.", 404);
  return apiOk({ payment: publicPayment(await refreshPayment(payment)) });
}
