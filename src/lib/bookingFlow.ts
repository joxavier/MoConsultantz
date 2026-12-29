import { Resend } from "resend";
import ical from "ical-generator";
import { MEETING_FORMAT, formatTorontoTime, formatUsd, getHost, type BookingHost, type BookingService } from "@/lib/booking";
import { addCalendarEvent, clearBusyCache } from "@/lib/bookingCalendar";
import { getBooking, updateBooking, type BookingRecord } from "@/lib/bookingStore";
import { confirmToken, type BitcoinQuote } from "@/lib/bitcoin";
import { captureOrder } from "@/lib/paypal";
import { formatMoney } from "@/lib/servicePrice";
import { getStripe } from "@/lib/stripe";
import { recordProviderPayment } from "@/lib/platform/payments";

// Confirming a booking: add it to the host's Google Calendar (with a Meet
// link when possible), then email the host and the client (with an .ics).
// Paid bookings are confirmed once Stripe reports the payment, by the webhook
// or the return page, whichever comes first.

// Google's own booking page for the calendar the site syncs with; offered as
// a fallback when the site can't show slots.
export const GOOGLE_APPOINTMENT_URL = "https://calendar.app.google/mZbkb2hmrNFWXtaN6";

const NOTIFY: Record<string, { inbox: string; from: string }> = {
  mo: { inbox: "josh@modevz.ca", from: "Mo <bookings@modevz.ca>" },
  joxavier: { inbox: "josh@modevz.ca", from: "Joshua Xavier <josh@modevz.ca>" },
  primaspaces: { inbox: "josh@modevz.ca", from: "Joshua Xavier <josh@modevz.ca>" },
  limelight: { inbox: "josh@modevz.ca", from: "Mo Bookings <bookings@modevz.ca>" },
};

const escapeHtml = (value: unknown) =>
  String(value ?? "").replace(/[&<>"']/g, (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[ch]!);

function serviceOf(booking: BookingRecord): { host: BookingHost; service?: BookingService } {
  const host = getHost(booking.host);
  return { host, service: host.services.find((s) => s.name === booking.service) };
}

// `paid` is what the client was charged, when that wasn't in US dollars.
async function sendEmails(booking: BookingRecord, paid?: string) {
  if (!process.env.RESEND_API_KEY) throw new Error("RESEND_API_KEY is not set");
  const resend = new Resend(process.env.RESEND_API_KEY);
  const { host } = serviceOf(booking);
  const notify = NOTIFY[host.key] || NOTIFY.mo;
  const start = new Date(booking.start);
  const end = new Date(booking.end);
  const when = formatTorontoTime(start);
  const where = booking.meetLink ? `Google Meet: ${booking.meetLink}` : `${MEETING_FORMAT}. The meeting link will follow by email.`;

  const calendar = ical({ name: "Booking" });
  calendar.createEvent({
    start,
    end,
    summary: `${booking.service} with ${host.name}`,
    description: `${MEETING_FORMAT}\n${where}`,
    location: booking.meetLink || MEETING_FORMAT,
    organizer: { name: host.name, email: notify.inbox },
  });

  const details = `
    <p><strong>Meeting:</strong> ${escapeHtml(booking.service)} (${escapeHtml(paid || formatUsd(booking.priceUsd))})</p>
    <p><strong>When:</strong> ${escapeHtml(when)}</p>
    <p><strong>Where:</strong> ${booking.meetLink ? `<a href="${escapeHtml(booking.meetLink)}">Google Meet</a>` : escapeHtml(MEETING_FORMAT)}</p>`;

  await resend.emails.send({
    from: "Bookings <bookings@modevz.ca>",
    to: notify.inbox,
    replyTo: booking.email,
    subject: `New booking: ${booking.service} with ${booking.name}`,
    html: `<h2>New booking with ${escapeHtml(host.name)}</h2>
      <p><strong>Name:</strong> ${escapeHtml(booking.name)}</p>
      <p><strong>Email:</strong> ${escapeHtml(booking.email)}</p>
      <p><strong>Phone:</strong> ${escapeHtml(booking.phone)}</p>
      ${details}
      ${booking.notes ? `<p><strong>Notes:</strong> ${escapeHtml(booking.notes)}</p>` : ""}
      ${booking.meetLink ? "" : "<p>No Meet link was created automatically; send one to the client.</p>"}`,
  });

  await resend.emails.send({
    from: notify.from,
    to: booking.email,
    replyTo: notify.inbox,
    subject: `You're booked: ${booking.service} with ${host.name}`,
    html: `<h2>You're booked!</h2>
      <p>Thanks ${escapeHtml(booking.name)}.</p>
      ${details}
      <p>The calendar invite is attached. Need to change something? Just reply to this email.</p>`,
    attachments: [{ filename: "booking.ics", content: Buffer.from(calendar.toString()).toString("base64") }],
  });
}

// Calendar event, then emails. Returns the booking as confirmed.
export async function confirmBooking(booking: BookingRecord, persist: boolean, paid?: string) {
  let meetLink = "";
  try {
    meetLink =
      (await addCalendarEvent({
        summary: `${booking.service}: ${booking.name}`,
        description: `${MEETING_FORMAT}\nClient: ${booking.name} <${booking.email}>${booking.phone ? `, ${booking.phone}` : ""}\n${booking.notes}`,
        start: new Date(booking.start),
        end: new Date(booking.end),
      })) || "";
  } catch (error: any) {
    console.error("Adding the booking to Google Calendar failed:", error?.message || error);
  }
  clearBusyCache();
  const confirmed: BookingRecord = { ...booking, status: "confirmed", meetLink };
  if (persist) await updateBooking(booking.id, { status: "confirmed", meetLink, paymentRef: booking.paymentRef });
  await sendEmails(confirmed, paid).catch((error) => console.error("Booking emails failed:", error?.message || error));
  return confirmed;
}

// After Stripe Checkout: confirm the booking if it's paid and not done yet.
export async function finalizePaidBooking(sessionId: string): Promise<{ status: "confirmed" | "unpaid" | "unknown"; booking?: BookingRecord }> {
  const session = await getStripe().checkout.sessions.retrieve(sessionId);
  const bookingId = session.metadata?.booking_id;
  if (session.metadata?.kind !== "booking" || !bookingId) return { status: "unknown" };
  const found = await getBooking(bookingId);
  if (!found) return { status: "unknown" };
  if (found.booking.status === "confirmed") return { status: "confirmed", booking: found.booking };
  if (session.payment_status !== "paid") return { status: "unpaid", booking: found.booking };
  await recordProviderPayment({
    provider: "stripe",
    ref: session.id,
    providerPayment: typeof session.payment_intent === "string" ? session.payment_intent : session.payment_intent?.id,
    kind: "booking",
    amountCents: session.amount_total ?? 0,
    currency: session.currency ?? "usd",
    description: `${found.booking.service} booking`,
    reference: bookingId,
    email: found.booking.email,
  });
  const currency = session.currency?.toUpperCase();
  const paid = (currency === "CAD" || currency === "EUR") && session.amount_total ? formatMoney(session.amount_total / 100, currency) : undefined;
  return { status: "confirmed", booking: await confirmBooking({ ...found.booking, paymentRef: `stripe:${session.id}` }, true, paid) };
}

// ---------- PayPal ----------

// After the customer approves in PayPal: capture the order, check it paid this
// booking in full, then confirm. Safe to call twice.
export async function finalizePayPalBooking(orderId: string, bookingId: string) {
  const found = await getBooking(bookingId);
  if (!found || found.booking.paymentRef !== `paypal:${orderId}`) return { status: "unknown" as const };
  if (found.booking.status === "confirmed") return { status: "confirmed" as const, booking: found.booking };
  const capture = await captureOrder(orderId);
  if (!capture.completed || capture.customId !== bookingId || capture.currency !== "USD" || capture.amountUsd < found.booking.priceUsd) {
    console.error("PayPal capture didn't match the booking:", { orderId, bookingId, capture });
    return { status: "unpaid" as const };
  }
  await recordProviderPayment({
    provider: "paypal",
    ref: orderId,
    providerPayment: capture.captureId,
    kind: "booking",
    amountCents: Math.round(capture.amountUsd * 100),
    currency: capture.currency,
    description: `${found.booking.service} booking`,
    reference: bookingId,
    email: found.booking.email,
  });
  return { status: "confirmed" as const, booking: await confirmBooking(found.booking, true) };
}

// ---------- Bitcoin ----------

export async function sendBitcoinPendingEmails(booking: BookingRecord, quote: BitcoinQuote, origin: string) {
  if (!process.env.RESEND_API_KEY) throw new Error("RESEND_API_KEY is not set");
  const resend = new Resend(process.env.RESEND_API_KEY);
  const { host } = serviceOf(booking);
  const notify = NOTIFY[host.key] || NOTIFY.mo;
  const when = formatTorontoTime(new Date(booking.start));
  const confirmUrl = `${origin}/api/payments/bitcoin?token=${encodeURIComponent(confirmToken({ k: "booking", id: booking.id, btc: quote.btc }))}`;

  await resend.emails.send({
    from: "Bookings <bookings@modevz.ca>",
    to: notify.inbox,
    replyTo: booking.email,
    subject: `Bitcoin booking to confirm: ${booking.service} with ${booking.name}`,
    html: `<h2>Bitcoin payment expected</h2>
      <p><strong>${escapeHtml(quote.btc)} BTC</strong> (US$${quote.usd} at US$${Math.round(quote.priceUsd).toLocaleString("en-US")}/BTC) to ${escapeHtml(quote.address)}.</p>
      <p>${escapeHtml(booking.service)} for ${escapeHtml(booking.name)} &lt;${escapeHtml(booking.email)}&gt;, ${escapeHtml(when)}. The slot is held for 12 hours.</p>
      <p>When the exact amount arrives, <a href="${escapeHtml(confirmUrl)}">confirm the payment</a>. That books the call, adds it to your calendar and emails the client.</p>`,
  });

  await resend.emails.send({
    from: notify.from,
    to: booking.email,
    replyTo: notify.inbox,
    subject: `Complete your booking: send ${quote.btc} BTC`,
    html: `<h2>Almost booked</h2>
      <p>Thanks ${escapeHtml(booking.name)}. To book your ${escapeHtml(booking.service)} on ${escapeHtml(when)}, send exactly:</p>
      <p style="font-size:20px"><strong>${escapeHtml(quote.btc)} BTC</strong></p>
      <p>to <code>${escapeHtml(quote.address)}</code></p>
      <p>We hold the time for 12 hours. Once the payment arrives we'll confirm by email with the calendar invite and Google Meet link.</p>`,
  });
}

// The owner confirms a Bitcoin payment arrived.
export async function confirmBitcoinBooking(bookingId: string) {
  const found = await getBooking(bookingId);
  if (!found) return { status: "unknown" as const };
  if (found.booking.status === "confirmed") return { status: "already" as const, booking: found.booking };
  return { status: "confirmed" as const, booking: await confirmBooking(found.booking, true) };
}
