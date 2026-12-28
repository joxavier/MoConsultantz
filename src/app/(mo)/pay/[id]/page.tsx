import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { isClickHouseConfigured } from "@/lib/clickhouse";
import QRCode from "qrcode";
import { ASSETS, QUOTE_MINUTES, isChain, paymentUri } from "@/lib/platform/chainPay";
import { formatAmount, getPayment, isManual, manualInstructions, readQuote, refreshPayment, type Payment } from "@/lib/platform/payments";
import { PROJECTS } from "@/lib/platform/projects";
import { ChainPayLive, CopyButton } from "./ChainPayLive";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Payment", robots: { index: false, follow: false } };

// modevz.ca/pay/<payment id>: how to pay an Interac e-Transfer, bank deposit
// or crypto payment started through the payments API
// (src/lib/platform/payments.ts).
// The id is long and random, so only the customer has the link.
export default async function PayPage({ params }: { params: { id: string } }) {
  if (!/^pay_[0-9a-f]{24}$/.test(params.id) || !isClickHouseConfigured()) notFound();
  const found = await getPayment(params.id).catch(() => null);
  if (!found || (!isManual(found.provider) && !isChain(found.provider))) notFound();
  if (isChain(found.provider)) return <CryptoPay payment={await refreshPayment(found)} />;
  const payment = found;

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

const withStatus = (url: string, payment: Payment, status: string) => {
  const target = new URL(url);
  target.searchParams.set("payment", payment.payment_id);
  target.searchParams.set("status", status);
  return target.toString();
};

function Row({ label, value, copy }: { label: string; value: string; copy?: string }) {
  return (
    <div className="flex items-center justify-between gap-3 border-b border-white/10 py-3 last:border-0">
      <div className="min-w-0">
        <p className="text-xs uppercase tracking-[0.14em] text-white/50">{label}</p>
        <p className="mt-0.5 break-all font-mono text-sm text-white/90" data-row={label}>{value}</p>
      </div>
      {copy && <CopyButton value={copy} label={label.toLowerCase()} />}
    </div>
  );
}

async function CryptoPay({ payment }: { payment: Payment }) {
  const q = readQuote(payment);
  if (!q) notFound();
  const asset = ASSETS[q.asset];
  const project = PROJECTS[payment.project].name;
  const uri = paymentUri(q, project, payment.description);
  const qr = await QRCode.toString(uri, { type: "svg", margin: 1, errorCorrectionLevel: "M", color: { dark: "#0b0b10", light: "#ffffff" } });
  const expired = new Date(q.expiresAt).getTime() < Date.now();
  const opensWallet = q.chain === "solana" || q.chain === "btc";

  return (
    <main className="min-h-screen bg-gradient-to-b from-[#0b0b10] via-[#14122a] to-[#0b0b10] px-4 pb-36 pt-32 text-white sm:pb-24">
      <div className="mx-auto max-w-lg rounded-3xl border border-white/10 bg-white/[0.04] p-6 sm:p-8">
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-white/60">{project} · Pay with {asset.name}</p>
        <h1 className="mt-3 text-3xl font-bold sm:text-4xl" data-crypto-amount>
          {q.amount} {asset.symbol}
        </h1>
        <p className="mt-1 text-white/60">
          {formatAmount(payment)} · {payment.description}
        </p>

        {payment.status === "pending" && !expired && (
          <>
            <div className="mx-auto mt-6 w-56 overflow-hidden rounded-2xl bg-white p-2 sm:w-64" aria-label="Payment QR code" role="img" dangerouslySetInnerHTML={{ __html: qr }} />
            {opensWallet && (
              <a href={uri} className="mt-6 block rounded-full bg-mo-gradient px-6 py-3 text-center font-semibold">
                Open in wallet
              </a>
            )}
            <div className="mt-6 rounded-2xl border border-white/10 bg-black/20 px-4">
              <Row label="Send exactly" value={`${q.amount} ${asset.symbol}`} copy={q.amount} />
              <Row label="To address" value={q.address} copy={q.address} />
              {q.destinationTag !== undefined && <Row label="Destination tag (required)" value={String(q.destinationTag)} copy={String(q.destinationTag)} />}
              <Row label="Network" value={q.asset === "usdc" ? "Solana (USDC, SPL token)" : asset.name} />
            </div>
            <p className="mt-4 text-sm leading-relaxed text-white/60">
              {q.chain === "sui" || q.chain === "btc"
                ? "Send the exact amount shown: the last digits are how we match your payment."
                : q.chain === "xrp"
                  ? "Include the destination tag, or we can't match your payment."
                  : "Scan with a Solana Pay wallet (Phantom, Solflare, Backpack) or open it in your wallet."}{" "}
              This price is held for {QUOTE_MINUTES} minutes (until {new Date(q.expiresAt).toLocaleTimeString("en-CA", { hour: "numeric", minute: "2-digit", timeZone: "America/Toronto" })} Toronto time).
            </p>
          </>
        )}
        {payment.status === "pending" && expired && (
          <p role="status" className="mt-8 rounded-2xl bg-white/5 p-4 text-white/80">
            This price has expired. If you&apos;ve already sent the payment, keep this page open: it will still be found. Otherwise <a className="underline" href={withStatus(payment.cancel_url, payment, "canceled")}>start again</a>.
          </p>
        )}

        <ChainPayLive paymentId={payment.payment_id} initial={payment.status} successUrl={withStatus(payment.success_url, payment, "paid")} />

        {payment.status === "pending" && (
          <a href={withStatus(payment.cancel_url, payment, "canceled")} className="mt-6 block text-center text-sm text-white/60 underline">
            Choose another way to pay
          </a>
        )}
      </div>
    </main>
  );
}
