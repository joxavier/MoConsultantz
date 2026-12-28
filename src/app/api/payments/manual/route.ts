import { NextResponse } from "next/server";
import { formatAmount, getPayment, manualInstructions, readManualConfirmToken, settleManualPayment } from "@/lib/platform/payments";
import { PROJECTS } from "@/lib/platform/projects";

export const dynamic = "force-dynamic";

// The owner's link for an Interac e-Transfer or bank deposit. Opening it (GET)
// shows the payment and two buttons; the answer is a POST, so email scanners
// that follow links can't confirm a payment by themselves.

const escapeHtml = (value: unknown) =>
  String(value ?? "").replace(/[&<>"']/g, (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[ch]!);

const page = (title: string, body: string) =>
  new NextResponse(
    `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>${escapeHtml(title)}</title>
<style>body{font-family:system-ui,sans-serif;background:#0b0b10;color:#f4f4f8;display:grid;place-items:center;min-height:100vh;margin:0;padding:20px}main{max-width:460px;width:100%;background:#17171f;border:1px solid #2a2a36;border-radius:20px;padding:28px;box-sizing:border-box}button{width:100%;padding:14px;border:0;border-radius:999px;font-size:16px;font-weight:600;cursor:pointer;margin-top:10px}.yes{background:linear-gradient(90deg,#8a2be2,#4169e1);color:#fff}.no{background:transparent;color:#c9cad8;border:1px solid #3a3a48}p{color:#c9cad8;line-height:1.6}code{color:#fff}</style></head><body><main>${body}</main></body></html>`,
    { headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" } },
  );

const expired = () => page("Link expired", "<h1>This link isn't valid</h1><p>It may have expired (links last 30 days).</p>");

export async function GET(req: Request) {
  const token = new URL(req.url).searchParams.get("token");
  const claim = readManualConfirmToken(token);
  const payment = claim ? await getPayment(claim.p).catch(() => null) : null;
  if (!payment) return expired();
  const { title } = manualInstructions(payment);
  const details = `<p><strong>${escapeHtml(formatAmount(payment))}</strong> by ${escapeHtml(title)} for ${escapeHtml(PROJECTS[payment.project].name)}: ${escapeHtml(payment.description)}<br>Reference code: <code>${escapeHtml(payment.provider_ref)}</code>${payment.email ? `<br>From: ${escapeHtml(payment.email)}` : ""}</p>`;
  if (payment.status !== "pending") {
    return page("Already answered", `<h1>Already ${payment.status === "paid" ? "confirmed" : escapeHtml(payment.status)}</h1>${details}<p>Nothing more to do.</p>`);
  }
  return page(
    `Confirm ${title}`,
    `<h1>Confirm ${escapeHtml(title)}</h1>${details}<p>Only confirm once the money is in the account.</p>
     <form method="post"><input type="hidden" name="token" value="${escapeHtml(token)}"><button class="yes" name="outcome" value="paid">Money received: confirm</button><button class="no" name="outcome" value="canceled">Not received: cancel it</button></form>`,
  );
}

export async function POST(req: Request) {
  const form = await req.formData().catch(() => null);
  const claim = readManualConfirmToken(typeof form?.get("token") === "string" ? (form!.get("token") as string) : null);
  const outcome = form?.get("outcome") === "paid" ? "paid" : form?.get("outcome") === "canceled" ? "canceled" : null;
  if (!claim || !outcome) return expired();
  try {
    const payment = await settleManualPayment(claim.p, outcome);
    if (!payment) return page("Not found", "<h1>Payment not found</h1>");
    if (payment.status !== outcome) return page("Already answered", `<h1>This payment is already ${escapeHtml(payment.status)}</h1>`);
    return page("Done", outcome === "paid" ? "<h1>Confirmed</h1><p>The payment is marked as paid and the project has been told.</p>" : "<h1>Cancelled</h1><p>The payment is marked as not received.</p>");
  } catch (error: any) {
    console.error("[payments] manual confirmation failed:", error?.message || error);
    return page("Something went wrong", "<h1>Something went wrong</h1><p>Please try the link again.</p>");
  }
}
