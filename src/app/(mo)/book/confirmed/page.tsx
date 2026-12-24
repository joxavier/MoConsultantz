import type { Metadata } from "next";
import Link from "next/link";
import { formatTorontoTime } from "@/lib/booking";
import { finalizePaidBooking } from "@/lib/bookingFlow";
import { isStripeConfigured } from "@/lib/stripe";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Booking", robots: { index: false, follow: false } };

// Stripe returns here after paying for a booking; confirming is idempotent,
// so it's safe if the webhook got there first.
export default async function BookingConfirmedPage({ searchParams }: { searchParams: { session_id?: string } }) {
  const sessionId = searchParams.session_id;
  let result: Awaited<ReturnType<typeof finalizePaidBooking>> = { status: "unknown" };
  if (sessionId && /^cs_[A-Za-z0-9_]+$/.test(sessionId) && isStripeConfigured()) {
    try {
      result = await finalizePaidBooking(sessionId);
    } catch (error: any) {
      console.error("Booking return failed:", error?.message || error);
    }
  }
  const booking = result.booking;

  return (
    <main className="min-h-screen bg-gradient-to-b from-[#0b0b10] via-[#14122a] to-[#0b0b10] px-4 pb-36 pt-32 text-white">
      <div className="mx-auto max-w-xl rounded-3xl border border-white/10 bg-white/[0.04] p-8 text-center">
        {result.status === "confirmed" && booking ? (
          <>
            <p className="text-4xl">🎉</p>
            <h1 className="mt-3 text-3xl font-bold">You&apos;re booked</h1>
            <p className="mt-4 text-white/80">
              {booking.service}, {formatTorontoTime(new Date(booking.start))}.
            </p>
            <p className="mt-2 text-white/70">
              {booking.meetLink ? (
                <>
                  Join on{" "}
                  <a href={booking.meetLink} className="font-semibold text-[#9db0ff] underline">
                    Google Meet
                  </a>
                  .
                </>
              ) : (
                "The Google Meet link will be in your confirmation email."
              )}
            </p>
            <p className="mt-2 text-sm text-white/60">A receipt and a calendar invite are on their way to {booking.email}.</p>
          </>
        ) : result.status === "unpaid" ? (
          <>
            <h1 className="text-3xl font-bold">Payment not finished</h1>
            <p className="mt-4 text-white/75">Nothing was charged and the time wasn&apos;t booked. You can try again.</p>
          </>
        ) : (
          <>
            <h1 className="text-3xl font-bold">Booking</h1>
            <p className="mt-4 text-white/75">We couldn&apos;t find that booking. If you were charged, your receipt email has the details, or reply to it and we&apos;ll sort it out.</p>
          </>
        )}
        <Link href="/book" className="mt-8 inline-block rounded-full bg-gradient-to-r from-[#8a2be2] to-[#4169e1] px-6 py-3 font-semibold">
          {result.status === "confirmed" ? "Book another call" : "Back to booking"}
        </Link>
      </div>
    </main>
  );
}
