import { NextRequest, NextResponse } from "next/server";
import { Resend } from "resend";
import { ACCREDITATION, INVESTMENT_RANGES, INVESTOR_INBOX, PAYMENT_METHODS, type InvestorOption } from "@/lib/domin8Investor";
import { clientIp, rateLimited } from "@/lib/moAuth";

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const FAILED = `We couldn't send your details. Please try again, or email ${INVESTOR_INBOX}.`;

const escapeHtml = (value: string) =>
  value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

const line = (value: unknown, max: number) => (typeof value === "string" ? value.replace(/\s+/g, " ").trim().slice(0, max) : "");
const labelOf = (options: InvestorOption[], value: unknown) => options.find((option) => option.value === value)?.label;

// Emails an investor inquiry to Josh. Nothing else keeps a copy, so it only
// reports success once the email has been accepted.
export async function POST(req: NextRequest) {
  if (rateLimited(`domin8-investor:${clientIp(req)}`, 5, 15 * 60)) {
    return NextResponse.json({ error: "Too many tries. Please wait a few minutes." }, { status: 429 });
  }
  const body = await req.json().catch(() => null);
  const name = line(body?.name, 120);
  const email = line(body?.email, 200);
  const phone = line(body?.phone, 40);
  const message = typeof body?.message === "string" ? body.message.trim().slice(0, 5000) : "";
  const range = labelOf(INVESTMENT_RANGES, body?.investmentRange);
  const method = labelOf(PAYMENT_METHODS, body?.paymentMethod);
  const accreditation = labelOf(ACCREDITATION, body?.accreditationStatus);

  if (!name || !EMAIL_PATTERN.test(email)) {
    return NextResponse.json({ error: "Please enter your name and a valid email address." }, { status: 400 });
  }
  if (!range || !method || !accreditation) {
    return NextResponse.json({ error: "Please choose an investment range, payment method and accreditation status." }, { status: 400 });
  }

  const rows: [string, string][] = [
    ["Name", name],
    ["Email", email],
    ["Phone", phone || "-"],
    ["Investment range", range],
    ["Payment method", method],
    ["Accreditation (self-declared)", accreditation],
  ];

  try {
    const { error } = await new Resend(process.env.RESEND_API_KEY).emails.send({
      from: "Domin8 AI <bookings@modevz.ca>",
      to: INVESTOR_INBOX,
      replyTo: email,
      subject: `Domin8 investor inquiry - ${name} (${range})`,
      html: `
        <h2>New Domin8 investor inquiry</h2>
        ${rows.map(([label, value]) => `<p><strong>${label}:</strong> ${escapeHtml(value)}</p>`).join("\n")}
        <p><strong>Message:</strong><br>${message ? escapeHtml(message).replace(/\n/g, "<br>") : "-"}</p>
        <p>Reply to this email to answer them directly.</p>
      `,
    });
    if (error) throw new Error(error.message);
  } catch (error: any) {
    console.error("Domin8 investor inquiry not sent:", error?.message || error);
    return NextResponse.json({ error: FAILED }, { status: 502 });
  }
  return NextResponse.json({ ok: true });
}
