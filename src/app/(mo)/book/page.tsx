import type { Metadata } from "next";
import MoCoinAmount, { CurrencyPicker } from "../components/MoCoinAmount";
import { MEETING_FORMAT, getHost } from "@/lib/booking";
import BookingWidget from "../components/BookingWidget";

// modevz.ca/book: the site's own booking page (replaces the Setmore links).
// Books with the Mo team by default; ?host=joxavier books Josh directly and
// ?host=primaspaces the Prima Spaces consultation.
export const metadata: Metadata = {
  title: "Book a Call",
  description: "Book a free 30-minute consultation or a paid working session with Mo. Virtual calls on Google Meet, Monday to Saturday.",
  alternates: { canonical: "/book" },
};

export default function BookPage({ searchParams }: { searchParams: { host?: string } }) {
  const host = getHost(searchParams.host);
  return (
    <main className="min-h-screen bg-gradient-to-b from-[#0b0b10] via-[#14122a] to-[#0b0b10] px-4 pb-36 pt-32 text-white sm:pb-24">
      {/* min-w-0: grid columns otherwise grow to fit the scrolling day strip,
          which made phones zoom the whole page out. */}
      <div className="mx-auto grid max-w-5xl gap-10 lg:grid-cols-[1fr_1.2fr]">
        <div className="min-w-0">
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-white/60">Book a call</p>
          <h1 className="mt-3 text-4xl font-bold leading-tight sm:text-5xl">{host.key === "mo" ? "Talk with the Mo team" : `Talk with ${host.name}`}</h1>
          <p className="mt-4 text-lg leading-relaxed text-white/75">
            Pick a meeting, a time that suits you and you&apos;ll get a calendar invite with the Google Meet link straight away.
          </p>
          <ul className="mt-8 space-y-3 text-white/80">
            {host.services.map((service) => (
              <li key={service.key} className="flex justify-between gap-4 border-b border-white/10 pb-3">
                <span>{service.name}</span>
                <span className="text-right text-white/60">
                  {service.minutes} min · <MoCoinAmount mocoin={service.mocoin} size="inline" />
                </span>
              </li>
            ))}
          </ul>
          {host.services.some((service) => service.mocoin > 0) && <CurrencyPicker className="mt-6" />}
          <p className="mt-6 text-sm text-white/55">{MEETING_FORMAT}. Monday to Saturday, 10:00 to 18:00 Toronto time, shown in your time zone.</p>
        </div>
        <div className="min-w-0 rounded-3xl border border-white/10 bg-white/[0.04] p-5 sm:p-8">
          <BookingWidget host={host.key} />
        </div>
      </div>
    </main>
  );
}
