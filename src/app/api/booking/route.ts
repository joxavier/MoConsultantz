import { randomBytes } from "crypto";
import { NextResponse } from "next/server";
import { getHost, getService, isOpenSlot } from "@/lib/booking";
import { busyBetween } from "@/lib/bookingAvailability";
import { GOOGLE_APPOINTMENT_URL, confirmBooking } from "@/lib/bookingFlow";
import { addBooking, isStoreConfigured, updateBooking, type BookingRecord } from "@/lib/bookingStore";
import { clientIp, rateLimited } from "@/lib/moAuth";
import { getStripe, isStripeConfigured } from "@/lib/stripe";

// Books a meeting. The slot is checked again here against the opening hours,
// the site's bookings and the host's Google Calendar. Free meetings are
// confirmed straight away; paid ones return an embedded Stripe Checkout and
// are confirmed when the payment completes (/api/stripe/webhook or the return
// page).

const text = (value: unknown, max: number) => (typeof value === "string" ? value.trim().slice(0, max) : "");

export async function POST(req: Request) {
  if (rateLimited(`booking:${clientIp(req)}`, 10, 10 * 60)) {
    return NextResponse.json({ error: "Too many booking attempts. Please try again in a few minutes." }, { status: 429 });
  }
  const body = await req.json().catch(() => null);
  const host = getHost(body?.host);
  const service = getService(host, body?.service);
  const name = text(body?.name, 120);
  const email = text(body?.email, 200);
  const phone = text(body?.phone, 40);
  const notes = text(body?.notes, 1000);
  const start = new Date(text(body?.start, 40));

  if (!service) return NextResponse.json({ error: "Choose a meeting type." }, { status: 400 });
  if (!name || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return NextResponse.json({ error: "Please include your name and a valid email." }, { status: 400 });
  if (Number.isNaN(start.getTime())) return NextResponse.json({ error: "Choose a time." }, { status: 400 });
  if (service.priceUsd > 0 && (!isStripeConfigured() || !isStoreConfigured())) {
    return NextResponse.json({ error: "Paid bookings aren't available right now.", fallbackUrl: GOOGLE_APPOINTMENT_URL }, { status: 503 });
  }

  const end = new Date(start.getTime() + service.minutes * 60_000);
  try {
    const busy = await busyBetween(new Date(start.getTime() - 86_400_000), new Date(end.getTime() + 86_400_000));
    if (!isOpenSlot(start, service.minutes, busy)) {
      return NextResponse.json({ error: "That time was just taken or isn't available. Please pick another." }, { status: 409 });
    }
  } catch (error: any) {
    console.error("Booking availability check failed:", error?.message || error);
    return NextResponse.json({ error: "We couldn't check availability right now.", fallbackUrl: GOOGLE_APPOINTMENT_URL }, { status: 503 });
  }

  const booking: BookingRecord = {
    id: randomBytes(8).toString("hex"),
    created: new Date().toISOString(),
    host: host.key,
    service: service.name,
    start: start.toISOString(),
    end: end.toISOString(),
    name,
    email,
    phone,
    notes,
    priceUsd: service.priceUsd,
    status: service.priceUsd > 0 ? "pending_payment" : "confirmed",
    stripeSession: "",
    meetLink: "",
  };

  try {
    if (service.priceUsd === 0) {
      // Saved first so the slot is taken, then calendar and emails.
      if (isStoreConfigured()) await addBooking({ ...booking, status: "pending_payment" });
      const confirmed = await confirmBooking(booking, isStoreConfigured());
      return NextResponse.json({ status: "confirmed", meetLink: confirmed.meetLink || null });
    }

    await addBooking(booking);
    const requestHost = (req.headers.get("host") || "").toLowerCase();
    const trusted = /^(?:[a-z0-9-]+\.)*(?:modevz\.ca|modevz\.com|moconsultantz\.com|vercel\.app)$|^localhost(?::\d+)?$/.test(requestHost);
    const origin = trusted ? `${requestHost.startsWith("localhost") ? "http" : "https"}://${requestHost}` : "https://modevz.ca";
    const session = await getStripe().checkout.sessions.create({
      ui_mode: "embedded",
      mode: "payment",
      customer_email: email,
      line_items: [
        {
          quantity: 1,
          price_data: {
            currency: "usd",
            unit_amount: service.priceUsd * 100,
            product_data: { name: `${service.name} with ${host.name}`, description: `${service.minutes}-minute virtual call (Google Meet).` },
          },
        },
      ],
      metadata: { kind: "booking", booking_id: booking.id, host: host.key, service: service.key, start: booking.start },
      payment_intent_data: { metadata: { kind: "booking", booking_id: booking.id } },
      // The slot is held for 30 minutes; Stripe's minimum session life is 30.
      expires_at: Math.floor(Date.now() / 1000) + 31 * 60,
      return_url: `${origin}/book/confirmed?session_id={CHECKOUT_SESSION_ID}`,
    });
    await updateBooking(booking.id, { stripeSession: session.id });
    return NextResponse.json({ status: "payment", clientSecret: session.client_secret });
  } catch (error: any) {
    console.error("Booking failed:", error?.message || error);
    return NextResponse.json({ error: "Something went wrong saving your booking. Please try again." }, { status: 502 });
  }
}
