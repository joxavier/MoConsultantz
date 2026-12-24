import { NextResponse } from "next/server";
import { finalizePayPalBooking } from "@/lib/bookingFlow";

// Step 2 of a PayPal booking: the customer approved the order in PayPal; the
// server captures it and confirms the booking.
export async function POST(req: Request) {
  const body = await req.json().catch(() => null);
  const orderId = typeof body?.orderId === "string" ? body.orderId.slice(0, 64) : "";
  const bookingId = typeof body?.bookingId === "string" ? body.bookingId.slice(0, 32) : "";
  if (!orderId || !bookingId) return NextResponse.json({ error: "Missing order." }, { status: 400 });
  try {
    const result = await finalizePayPalBooking(orderId, bookingId);
    if (result.status !== "confirmed") return NextResponse.json({ error: "The PayPal payment didn't go through. Nothing was booked." }, { status: 402 });
    return NextResponse.json({ status: "confirmed", meetLink: result.booking?.meetLink || null });
  } catch (error: any) {
    console.error("PayPal capture failed:", error?.message || error);
    return NextResponse.json({ error: "We couldn't complete the PayPal payment. Please try again." }, { status: 502 });
  }
}
