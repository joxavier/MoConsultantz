import { randomBytes } from "crypto";
import { NextResponse } from "next/server";
import { getHost, getService, isOpenSlot } from "@/lib/booking";
import { busyBetween } from "@/lib/bookingAvailability";
import { isBitcoinConfigured, quoteBitcoin } from "@/lib/bitcoin";
import { GOOGLE_APPOINTMENT_URL, confirmBooking, sendBitcoinPendingEmails } from "@/lib/bookingFlow";
import { addBooking, isStoreConfigured, updateBooking, type BookingRecord } from "@/lib/bookingStore";
import { clientIp, rateLimited } from "@/lib/moAuth";
import { createOrder, isPayPalConfigured } from "@/lib/paypal";
import { getMoCoinPrice } from "@/lib/mocoinPrice";
import { convertMoCoin, formatMoney, type CardCurrency } from "@/lib/servicePrice";
import { siteOrigin } from "@/lib/siteOrigin";
import { getStripe, isStripeConfigured } from "@/lib/stripe";

// Books a meeting. The slot is checked again here against the opening hours,
// the site's bookings and the host's Google Calendar. Free meetings are
// confirmed straight away. Paid ones are priced in MoCoin and charged at its
// live price: worked out here, never taken from the browser, which only says
// what it showed (`expected`) so nobody pays more than they saw. They take
// `payment`:
// - "card": an embedded Stripe Checkout, confirmed by /api/stripe/webhook or
//   the return page, in `currency` (USD, CAD or EUR);
// - "paypal": a PayPal order, confirmed when /api/booking/paypal captures it;
// - "bitcoin": a quote to the owner's address, confirmed by the owner from the
//   link they're emailed (/api/payments/bitcoin).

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
  const payment = body?.payment === "paypal" || body?.payment === "bitcoin" ? body.payment : "card";
  const available = { card: isStripeConfigured(), paypal: isPayPalConfigured(), bitcoin: isBitcoinConfigured() }[payment as "card" | "paypal" | "bitcoin"];
  if (service.mocoin > 0 && (!available || !isStoreConfigured())) {
    return NextResponse.json({ error: "That payment method isn't available right now.", fallbackUrl: GOOGLE_APPOINTMENT_URL }, { status: 503 });
  }

  let amountUsd = 0;
  let card: { amount: number; currency: CardCurrency } = { amount: 0, currency: "USD" };
  if (service.mocoin > 0) {
    const price = await getMoCoinPrice().catch(() => null);
    const inUsd = convertMoCoin(service.mocoin, price?.servicePriceUsd, "USD", price?.rates);
    const currency: CardCurrency = payment === "card" && (body?.currency === "CAD" || body?.currency === "EUR") ? body.currency : "USD";
    const inCurrency = convertMoCoin(service.mocoin, price?.servicePriceUsd, currency, price?.rates);
    if (!inUsd || !inCurrency) {
      return NextResponse.json({ error: "We can't get MoCoin's live price right now, so we can't take payment. Please try again in a minute.", fallbackUrl: GOOGLE_APPOINTMENT_URL }, { status: 503 });
    }
    amountUsd = inUsd;
    card = { amount: inCurrency, currency };
    const expected = Number(body?.expected);
    const due = payment === "bitcoin" ? convertMoCoin(service.mocoin, price?.servicePriceUsd, "BTC", price?.rates) : inCurrency;
    const shownIn = payment === "bitcoin" ? "BTC" : currency;
    if (expected > 0 && body?.currency === shownIn && due && due > expected * 1.02) {
      return NextResponse.json({ error: `The live price just moved: this session is now ${formatMoney(due, shownIn)}. Check the new price and try again.` }, { status: 422 });
    }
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
    priceUsd: amountUsd,
    status: service.mocoin > 0 ? "pending_payment" : "confirmed",
    paymentRef: "",
    meetLink: "",
  };

  try {
    if (service.mocoin === 0) {
      // Saved first so the slot is taken, then calendar and emails.
      if (isStoreConfigured()) await addBooking({ ...booking, status: "pending_payment" });
      const confirmed = await confirmBooking(booking, isStoreConfigured());
      return NextResponse.json({ status: "confirmed", meetLink: confirmed.meetLink || null });
    }

    const description = `${service.name} with ${host.name} (${service.minutes}-minute virtual call)`;

    if (payment === "paypal") {
      await addBooking(booking);
      const orderId = await createOrder({ amountUsd, description, customId: booking.id });
      await updateBooking(booking.id, { paymentRef: `paypal:${orderId}` });
      return NextResponse.json({ status: "paypal", orderId, bookingId: booking.id });
    }

    if (payment === "bitcoin") {
      const quote = await quoteBitcoin(amountUsd, description);
      const pending = { ...booking, status: "pending_bitcoin" as const, paymentRef: `btc:${quote.btc}` };
      await addBooking(pending);
      await sendBitcoinPendingEmails(pending, quote, siteOrigin(req));
      return NextResponse.json({ status: "bitcoin", quote });
    }

    await addBooking(booking);
    const origin = siteOrigin(req);
    const session = await getStripe().checkout.sessions.create({
      ui_mode: "embedded",
      mode: "payment",
      customer_email: email,
      line_items: [
        {
          quantity: 1,
          price_data: {
            currency: card.currency.toLowerCase(),
            unit_amount: card.amount * 100,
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
    await updateBooking(booking.id, { paymentRef: `stripe:${session.id}` });
    return NextResponse.json({ status: "payment", clientSecret: session.client_secret });
  } catch (error: any) {
    console.error("Booking failed:", error?.message || error);
    return NextResponse.json({ error: "Something went wrong saving your booking. Please try again." }, { status: 502 });
  }
}
