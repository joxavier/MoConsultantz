import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { isClickHouseConfigured } from "@/lib/clickhouse";
import { formatAmount, getPayment, isManual, manualInstructions } from "@/lib/platform/payments";
import { PROJECTS } from "@/lib/platform/projects";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Payment", robots: { index: false, follow: false } };

// modevz.ca/pay/<payment id>: how to pay an Interac e-Transfer or bank
// deposit started through the payments API (src/lib/platform/payments.ts).
// The id is long and random, so only the customer has the link.
export default async function PayPage({ params }: { params: { id: string } }) {
  if (!/^pay_[0-9a-f]{24}$/.test(params.id) || !isClickHouseConfigured()) notFound();
  const payment = await getPayment(params.id).catch(() => null);
  if (!payment || !isManual(payment.provider)) notFound();

  const { title, lines } = manualInstructions(payment);
  const project = PROJECTS[payment.project].name;
  const back = (url: string, status: string) => {
    const target = new URL(url);
    target.searchParams.set("payment", payment.payment_id);
    target.searchParams.set("status", status);
    return target.toString();
  };

  return (
    <main className="min-h-screen bg-gradient-to-b from-[#0b0b10] via-[#14122a] to-[#0b0b10] px-4 pb-36 pt-32 text-white sm:pb-24">
      <div className="mx-auto max-w-lg rounded-3xl border border-white/10 bg-white/[0.04] p-6 sm:p-8">
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-white/60">{project} · {title}</p>
        <h1 className="mt-3 text-3xl font-bold sm:text-4xl">{formatAmount(payment)}</h1>
        <p className="mt-2 text-white/75">{payment.description}</p>

        {payment.status === "paid" ? (
          <p role="status" className="mt-8 rounded-2xl bg-emerald-400/10 p-4 font-semibold text-emerald-300">Payment received. Thank you!</p>
        ) : payment.status === "pending" ? (
          <>
            <div className="mt-8">
              <p className="text-sm text-white/60">Reference code (include it so we can match your payment)</p>
              <p className="mt-1 select-all font-mono text-3xl font-bold tracking-widest" data-reference>{payment.provider_ref}</p>
            </div>
            <div className="mt-6 space-y-1 rounded-2xl border border-white/10 bg-black/20 p-4 leading-relaxed text-white/85" data-instructions>
              {lines.map((line, index) => (
                <p key={index} className="break-words">{line}</p>
              ))}
            </div>
            <p className="mt-4 text-sm text-white/60">We&apos;ll confirm by email once it arrives, usually within one business day.</p>
            <div className="mt-8 flex flex-col gap-3 sm:flex-row">
              <a href={back(payment.success_url, "pending")} className="flex-1 rounded-full bg-mo-gradient px-6 py-3 text-center font-semibold">I&apos;ve sent it</a>
              <a href={back(payment.cancel_url, "canceled")} className="flex-1 rounded-full border border-white/20 px-6 py-3 text-center font-semibold text-white/80">Choose another way to pay</a>
            </div>
          </>
        ) : (
          <p role="status" className="mt-8 rounded-2xl bg-white/5 p-4 text-white/80">
            This payment is {payment.status === "refunded" ? "refunded" : "closed"}. <a className="underline" href={payment.cancel_url}>Back to {project}</a>
          </p>
        )}
      </div>
    </main>
  );
}
