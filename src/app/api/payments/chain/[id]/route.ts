import { NextResponse } from "next/server";
import { clientIp, rateLimited } from "@/lib/moAuth";
import { isChain } from "@/lib/platform/chainPay";
import { getPayment, refreshPayment } from "@/lib/platform/payments";

export const dynamic = "force-dynamic";

// The pay page asks this every few seconds while a crypto payment is open:
// it checks the chain (at most every 10 seconds per payment) and says whether
// the payment has arrived. Only the status: the page already has the rest.
export async function GET(req: Request, { params }: { params: { id: string } }) {
  const headers = { "Cache-Control": "no-store" };
  if (rateLimited(`chain-status:${clientIp(req)}`, 60, 60)) return NextResponse.json({ error: "Too many requests." }, { status: 429, headers });
  const payment = /^pay_[0-9a-f]{24}$/.test(params.id) ? await getPayment(params.id).catch(() => null) : null;
  if (!payment || !isChain(payment.provider)) return NextResponse.json({ error: "Not found." }, { status: 404, headers });
  const current = await refreshPayment(payment);
  return NextResponse.json({ status: current.status }, { headers });
}
