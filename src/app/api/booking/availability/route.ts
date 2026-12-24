import { NextResponse } from "next/server";
import { BOOKING_TIMEZONE, MAX_DAYS_AHEAD, addDays, getHost, getService } from "@/lib/booking";
import { openSlots, todayInToronto } from "@/lib/bookingAvailability";
import { GOOGLE_APPOINTMENT_URL } from "@/lib/bookingFlow";

export const dynamic = "force-dynamic";

// GET /api/booking/availability?host=joxavier&service=web-development&from=2027-01-04&days=14
export async function GET(req: Request) {
  const params = new URL(req.url).searchParams;
  const host = getHost(params.get("host"));
  const service = getService(host, params.get("service")) || host.services[0];
  const today = todayInToronto();
  const requested = params.get("from") || today;
  const from = /^\d{4}-\d{2}-\d{2}$/.test(requested) && requested >= today ? requested : today;
  const days = Math.min(14, Math.max(1, Number(params.get("days")) || 14));
  if (from > addDays(today, MAX_DAYS_AHEAD)) return NextResponse.json({ timezone: BOOKING_TIMEZONE, days: [] });

  try {
    return NextResponse.json(
      { timezone: BOOKING_TIMEZONE, service: service.key, days: await openSlots(from, days, service.minutes) },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (error: any) {
    console.error("Booking availability failed:", error?.message || error);
    return NextResponse.json({ error: "We couldn't check availability right now.", fallbackUrl: GOOGLE_APPOINTMENT_URL }, { status: 503 });
  }
}
