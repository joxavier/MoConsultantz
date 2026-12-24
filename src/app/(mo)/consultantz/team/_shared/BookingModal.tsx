"use client";

import BookingWidget from "../../../components/BookingWidget";

// Booking pop-up for team pages: the site's own booking (see BookingWidget and
// src/lib/booking.ts). `host` picks whose calendar, meeting types and prices.
export default function BookingModal({ open, onClose, host, hostName }: { open: boolean; onClose: () => void; host: "joxavier" | "limelight"; hostName: string }) {
  if (!open) return null;
  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="booking-title"
      className="fixed inset-0 z-[1001] flex items-end justify-center bg-black/80 p-0 sm:items-center sm:p-5"
      onClick={(event) => event.target === event.currentTarget && onClose()}
    >
      <div data-booking-sheet className="max-h-[92dvh] w-full max-w-lg overflow-y-auto overscroll-contain rounded-t-3xl pb-[max(1.5rem,env(safe-area-inset-bottom))] border border-[#8a2be2]/30 bg-gradient-to-br from-[#16161d] to-[#22184a] p-6 sm:rounded-3xl sm:p-8">
        <div className="mb-6 flex items-start justify-between gap-4">
          <h2 id="booking-title" className="text-2xl font-semibold text-white">
            Book a call with {hostName}
          </h2>
          <button type="button" onClick={onClose} aria-label="Close" className="text-2xl leading-none text-white/80 hover:text-white">
            ✕
          </button>
        </div>
        <BookingWidget host={host} onDone={onClose} />
      </div>
    </div>
  );
}
