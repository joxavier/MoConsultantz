import type { Metadata } from "next";
import Link from "next/link";
import { getStripe, isStripeConfigured } from "@/lib/stripe";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "MoPass",
  robots: { index: false, follow: false },
};

type Outcome = { status: "complete" | "open" | "unknown"; email?: string | null; summary?: string };

// Stripe sends the customer here after the embedded checkout, with the
// session id; its status says whether the subscription started.
async function lookup(sessionId: string | undefined): Promise<Outcome> {
  if (!sessionId || !/^cs_[A-Za-z0-9_]+$/.test(sessionId) || !isStripeConfigured()) return { status: "unknown" };
  try {
    const session = await getStripe().checkout.sessions.retrieve(sessionId);
    const meta = session.metadata || {};
    const summary = meta.amount_usd ? `$${meta.amount_usd} of MoCoin plus the $${meta.service_fee_usd} service fee, ${meta.period}` : undefined;
    if (session.status === "complete") return { status: "complete", email: session.customer_details?.email, summary };
    if (session.status === "open") return { status: "open" };
  } catch (error: any) {
    console.error("MoPass return lookup failed:", error?.message || error);
  }
  return { status: "unknown" };
}

export default async function MoPassReturnPage({ searchParams }: { searchParams: { session_id?: string } }) {
  const outcome = await lookup(searchParams.session_id);

  return (
    <main className="min-h-screen bg-black px-6 pb-24 pt-32 text-white" style={{ fontFamily: "'Space Mono', monospace" }}>
      <div className="mx-auto max-w-xl rounded-2xl border-2 border-[#3ca5de]/50 bg-gradient-to-br from-[#3ca5de]/15 to-[#8743f7]/15 p-8 text-center">
        {outcome.status === "complete" ? (
          <>
            <div className="text-5xl">💎</div>
            <h1 className="mt-4 text-3xl font-bold">You&apos;re stacking</h1>
            <p className="mt-4 leading-relaxed text-gray-300">
              Your MoPass subscription is active{outcome.summary ? `: ${outcome.summary}` : ""}.
              {outcome.email ? ` A receipt is on its way to ${outcome.email}.` : ""}
            </p>
            <p className="mt-3 text-sm text-gray-400">Manage or cancel it any time from the link in your Stripe receipt.</p>
          </>
        ) : outcome.status === "open" ? (
          <>
            <h1 className="text-3xl font-bold">Checkout isn&apos;t finished</h1>
            <p className="mt-4 text-gray-300">Your payment didn&apos;t go through, so nothing was charged. You can try again.</p>
          </>
        ) : (
          <>
            <h1 className="text-3xl font-bold">MoPass</h1>
            <p className="mt-4 text-gray-300">We couldn&apos;t find that checkout. If you were charged, your Stripe receipt has the details.</p>
          </>
        )}
        <div className="mt-8 flex flex-col justify-center gap-3 sm:flex-row">
          <Link href="/vestmentz/mocoin#MoPass" className="rounded-full bg-gradient-to-r from-[#3ca5de] to-[#8743f7] px-6 py-3 font-bold">
            {outcome.status === "complete" ? "Back to MoCoin" : "Set up MoPass"}
          </Link>
          <Link href="/vestmentz/mocoin/strategicReserve" className="rounded-full border-2 border-white/40 px-6 py-3 font-bold">
            Strategic Reserve
          </Link>
        </div>
      </div>
    </main>
  );
}
