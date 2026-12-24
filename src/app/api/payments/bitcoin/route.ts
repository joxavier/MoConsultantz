import { NextResponse } from "next/server";
import { readConfirmToken } from "@/lib/bitcoin";
import { confirmBitcoinBooking } from "@/lib/bookingFlow";
import { sendMoPassBitcoinConfirmed } from "@/lib/mopassNotify";

// The owner's "confirm the payment" link for Bitcoin. Opening it (GET) only
// shows what's being confirmed and a button; confirming is a POST, so email
// scanners that follow links can't confirm a payment by themselves.

const escapeHtml = (value: unknown) =>
  String(value ?? "").replace(/[&<>"']/g, (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[ch]!);

const page = (title: string, body: string) =>
  new NextResponse(
    `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>${escapeHtml(title)}</title>
<style>body{font-family:system-ui,sans-serif;background:#0b0b10;color:#f4f4f8;display:grid;place-items:center;min-height:100vh;margin:0;padding:20px}main{max-width:460px;background:#17171f;border:1px solid #2a2a36;border-radius:20px;padding:28px}button{width:100%;padding:14px;border:0;border-radius:999px;background:linear-gradient(90deg,#8a2be2,#4169e1);color:#fff;font-size:16px;font-weight:600;cursor:pointer}p{color:#c9cad8;line-height:1.6}</style></head><body><main>${body}</main></body></html>`,
    { headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" } },
  );

export async function GET(req: Request) {
  const token = new URL(req.url).searchParams.get("token");
  const payload = readConfirmToken(token);
  if (!payload) return page("Link expired", "<h1>This link isn't valid</h1><p>It may have expired (links last 14 days).</p>");
  const what = payload.k === "booking" ? `the booking <code>${escapeHtml(payload.id)}</code>` : `MoPass for ${escapeHtml(payload.name)} &lt;${escapeHtml(payload.email)}&gt;`;
  return page(
    "Confirm Bitcoin payment",
    `<h1>Confirm Bitcoin payment</h1><p>Only confirm once <strong>${escapeHtml(payload.btc)} BTC</strong> has arrived for ${what}.</p>
     <form method="post"><input type="hidden" name="token" value="${escapeHtml(token)}"><button type="submit">Payment received: confirm</button></form>`,
  );
}

export async function POST(req: Request) {
  const form = await req.formData().catch(() => null);
  const payload = readConfirmToken(typeof form?.get("token") === "string" ? (form!.get("token") as string) : null);
  if (!payload) return page("Link expired", "<h1>This link isn't valid</h1><p>It may have expired.</p>");
  try {
    if (payload.k === "booking") {
      const result = await confirmBitcoinBooking(payload.id);
      if (result.status === "unknown") return page("Not found", "<h1>Booking not found</h1>");
      return page("Confirmed", result.status === "already" ? "<h1>Already confirmed</h1><p>Nothing more to do.</p>" : "<h1>Booked</h1><p>The call is on your calendar and the client has their confirmation.</p>");
    }
    await sendMoPassBitcoinConfirmed(payload);
    return page("Confirmed", "<h1>Confirmed</h1><p>The customer has been told their payment arrived. Send their MoCoin to the wallet in the earlier email.</p>");
  } catch (error: any) {
    console.error("Bitcoin confirmation failed:", error?.message || error);
    return page("Something went wrong", "<h1>Something went wrong</h1><p>Please try the link again.</p>");
  }
}
