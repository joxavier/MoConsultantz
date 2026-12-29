'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import type { StripeEmbeddedCheckout } from '@stripe/stripe-js';
import { MEETING_FORMAT, getHost } from '@/lib/booking';
import { formatMoCoin } from '@/lib/servicePrice';
import { useCurrency } from './useCurrency';
import { getStripeJs } from '@/lib/stripeClient';
import { BitcoinPayment, MethodPicker, PayPalButtons, usePaymentMethods, type BitcoinQuote, type PaymentMethod } from './payments';
import MoCoinAmount, { useServiceMoney } from './MoCoinAmount';

// The site's own booking (replacing Setmore): pick a meeting type, a day and
// a time (shown in the visitor's time zone, from /api/booking/availability),
// then your details. Free meetings are booked at once; paid ones are paid by
// card (Stripe's embedded checkout), PayPal or Bitcoin (to the owner's
// address, confirmed by hand). Every meeting is a virtual call on Google Meet.

type Day = { date: string; slots: string[] };
type Step = 'service' | 'time' | 'details' | 'payment' | 'bitcoin' | 'done';

const GOOGLE_APPOINTMENT_URL = 'https://calendar.app.google/mZbkb2hmrNFWXtaN6';

const field =
  'w-full rounded-xl border border-white/15 bg-white/[0.06] px-4 py-3 text-white placeholder-white/40 focus:border-[#7b93ff] focus:outline-none focus:ring-2 focus:ring-[#7b93ff]/30';
const primary =
  'w-full rounded-full bg-gradient-to-r from-[#8a2be2] to-[#4169e1] px-6 py-4 font-semibold text-white transition-opacity hover:opacity-90 disabled:opacity-50';

export default function BookingWidget({ host: hostKey = 'mo', onDone }: { host?: string; onDone?: () => void }) {
  const host = getHost(hostKey);
  const [step, setStep] = useState<Step>('service');
  const [serviceKey, setServiceKey] = useState(host.services[0].key);
  const service = host.services.find((entry) => entry.key === serviceKey) || host.services[0];
  const [days, setDays] = useState<Day[] | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [day, setDay] = useState<string | null>(null);
  const [start, setStart] = useState<string | null>(null);
  const [details, setDetails] = useState({ name: '', email: '', phone: '', notes: '' });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [meetLink, setMeetLink] = useState<string | null>(null);
  const methods = usePaymentMethods();
  const money = useServiceMoney();
  const [payMethod, setPayMethod] = useState<PaymentMethod>('card');
  // What this payment method charges: cards take the visitor's currency (US
  // dollars for someone browsing in bitcoin), PayPal US dollars, Bitcoin BTC.
  const [currency] = useCurrency();
  const charge = money(service.mocoin, payMethod === 'bitcoin' ? 'BTC' : payMethod === 'paypal' || currency === 'BTC' ? 'USD' : currency);
  const [quote, setQuote] = useState<BitcoinQuote | null>(null);
  const bookingIdRef = useRef<string | null>(null);
  const detailsValid = details.name.trim().length > 0 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(details.email.trim());
  const checkoutRef = useRef<StripeEmbeddedCheckout | null>(null);
  const rootRef = useRef<HTMLDivElement>(null);
  const dayStripRef = useRef<HTMLDivElement>(null);
  const mountRef = useRef<HTMLDivElement>(null);
  const timeZone = useMemo(() => (typeof Intl !== 'undefined' ? Intl.DateTimeFormat().resolvedOptions().timeZone : ''), []);

  useEffect(() => () => checkoutRef.current?.destroy(), []);

  // Keep the chosen day visible in the strip.
  useEffect(() => {
    const strip = dayStripRef.current;
    const button = strip?.querySelector<HTMLElement>(`[data-day="${day}"]`);
    if (strip && button) strip.scrollTo({ left: Math.max(0, button.offsetLeft - strip.offsetLeft - 4), behavior: 'smooth' });
  }, [day]);

  // Each step starts at its top, so on a phone the next choice is in view
  // (in the pop-up, that's the sheet's own scroll).
  const firstStep = useRef(true);
  useEffect(() => {
    if (firstStep.current) {
      firstStep.current = false;
      return;
    }
    const root = rootRef.current;
    if (!root) return;
    const sheet = root.closest('[data-booking-sheet]');
    if (sheet) sheet.scrollTo({ top: 0, behavior: 'smooth' });
    else if (root.getBoundingClientRect().top < 0) root.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }, [step]);

  // Slots for the chosen meeting length, re-fetched when it changes.
  useEffect(() => {
    if (step !== 'time') return;
    let cancelled = false;
    setDays(null);
    setLoadError(null);
    fetch(`/api/booking/availability?host=${host.key}&service=${service.key}&days=14`, { cache: 'no-store' })
      .then(async (response) => {
        const data = await response.json().catch(() => ({}));
        if (!response.ok) throw new Error(data.error || "We couldn't load times.");
        return data;
      })
      .then((data: { days: Day[] }) => {
        if (cancelled) return;
        setDays(data.days);
      })
      .catch((err) => !cancelled && setLoadError(err.message));
    return () => {
      cancelled = true;
    };
  }, [step, host.key, service.key]);

  // Group slots by the visitor's own calendar day.
  const localDays = useMemo(() => {
    const groups = new Map<string, string[]>();
    for (const slot of (days || []).flatMap((entry) => entry.slots)) {
      const key = new Date(slot).toLocaleDateString('en-CA');
      groups.set(key, [...(groups.get(key) || []), slot]);
    }
    return Array.from(groups, ([date, slots]) => ({ date, slots }));
  }, [days]);

  useEffect(() => {
    if (localDays.length && !localDays.some((entry) => entry.date === day)) setDay(localDays[0].date);
  }, [localDays, day]);

  const dayLabel = (date: string) => new Date(`${date}T12:00:00`).toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' });
  const timeLabel = (iso: string) => new Date(iso).toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' });
  const whenLabel = (iso: string) =>
    new Date(iso).toLocaleString(undefined, { weekday: 'long', month: 'long', day: 'numeric', hour: 'numeric', minute: '2-digit' });

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    // PayPal pays through its own buttons, never the form.
    if (service.mocoin > 0 && payMethod === 'paypal') return;
    setBusy(true);
    setError(null);
    try {
      const response = await fetch('/api/booking', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ host: host.key, service: service.key, start, ...details, payment: payMethod, currency: charge?.currency, expected: charge?.amount }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        if (response.status === 409) {
          setStart(null);
          setStep('time');
        }
        throw new Error(data.error || 'Something went wrong. Please try again.');
      }
      if (data.status === 'confirmed') {
        setMeetLink(data.meetLink);
        setStep('done');
        return;
      }
      if (data.status === 'bitcoin') {
        setQuote(data.quote);
        setStep('bitcoin');
        return;
      }
      const stripe = await getStripeJs();
      if (!stripe) throw new Error("Payment couldn't load. Check your connection and try again.");
      checkoutRef.current?.destroy();
      const checkout = await stripe.initEmbeddedCheckout({ fetchClientSecret: async () => data.clientSecret });
      checkoutRef.current = checkout;
      setStep('payment');
      requestAnimationFrame(() => mountRef.current && checkout.mount(mountRef.current));
    } catch (err: any) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const daySlots = localDays.find((entry) => entry.date === day)?.slots || [];
  const selectedDay = day ? new Date(`${day}T12:00:00`) : null;
  // Morning / Afternoon / Evening in the visitor's own time.
  const slotGroups = [
    { label: 'Morning', slots: daySlots.filter((slot) => new Date(slot).getHours() < 12) },
    { label: 'Afternoon', slots: daySlots.filter((slot) => new Date(slot).getHours() >= 12 && new Date(slot).getHours() < 17) },
    { label: 'Evening', slots: daySlots.filter((slot) => new Date(slot).getHours() >= 17) },
  ].filter((group) => group.slots.length);

  return (
    <div ref={rootRef} className="min-w-0 max-w-full scroll-mt-28 text-left text-white">
      {/* Summary of what's chosen so far */}
      {step !== 'service' && step !== 'done' && step !== 'bitcoin' && (
        <button type="button" onClick={() => setStep('service')} className="mb-5 flex w-full items-center justify-between gap-3 rounded-xl text-left border border-white/10 bg-white/[0.04] px-4 py-3 text-sm">
          <span>
            <span className="font-semibold">{service.name}</span> · {service.minutes} min · <MoCoinAmount mocoin={service.mocoin} size="inline" />
            {start && step !== 'time' && <span className="block text-white/70">{whenLabel(start)}</span>}
          </span>
          <span className="text-[#9db0ff]">Change</span>
        </button>
      )}

      {step === 'service' && (
        <div>
          <p className="mb-3 text-sm text-white/70">{MEETING_FORMAT}</p>
          <div className="space-y-3">
            {host.services.map((entry) => (
              <button
                key={entry.key}
                type="button"
                onClick={() => {
                  setServiceKey(entry.key);
                  setStart(null);
                  setStep('time');
                }}
                className={`flex w-full items-start justify-between gap-4 rounded-2xl border px-5 py-4 text-left transition-colors ${
                  entry.key === serviceKey ? 'border-[#7b93ff] bg-[#7b93ff]/10' : 'border-white/15 hover:border-white/40'
                }`}
              >
                <span>
                  <span className="block font-semibold">{entry.name}</span>
                  <span className="mt-1 block text-sm text-white/65">{entry.description}</span>
                </span>
                <span className="shrink-0 text-right text-sm">
                  <MoCoinAmount mocoin={entry.mocoin} />
                  <span className="text-white/60">{entry.minutes} min</span>
                </span>
              </button>
            ))}
          </div>
        </div>
      )}

      {step === 'time' && (
        <div>
          {loadError ? (
            <div className="rounded-xl border border-amber-300/40 bg-amber-300/10 p-4 text-sm">
              <p>{loadError}</p>
              <a href={GOOGLE_APPOINTMENT_URL} target="_blank" rel="noopener noreferrer" className="mt-2 inline-block font-semibold text-[#9db0ff] underline">
                Book on Google Calendar instead
              </a>
            </div>
          ) : !days ? (
            <p className="py-8 text-center text-white/70">Finding open times…</p>
          ) : localDays.length === 0 ? (
            <p className="py-8 text-center text-white/70">No open times in the next two weeks. Please check back soon.</p>
          ) : (
            <>
              {/* Days: a swipeable strip of large, thumb-sized cards. */}
              <div className="relative -mx-1">
                <div
                  ref={dayStripRef}
                  className="flex snap-x snap-proximity gap-2 overflow-x-auto px-1 pb-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
                  role="tablist"
                  aria-label="Day"
                >
                  {localDays.map((entry) => {
                    const date = new Date(`${entry.date}T12:00:00`);
                    const selected = entry.date === day;
                    return (
                      <button
                        key={entry.date}
                        type="button"
                        role="tab"
                        aria-selected={selected}
                        aria-label={`${date.toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' })}, ${entry.slots.length} times`}
                        data-day={entry.date}
                        onClick={() => setDay(entry.date)}
                        className={`flex min-h-[84px] w-[68px] shrink-0 snap-start flex-col items-center justify-center rounded-2xl border px-1 py-2 transition-colors ${
                          selected ? 'border-[#7b93ff] bg-[#7b93ff]/20' : 'border-white/15 active:bg-white/10'
                        }`}
                      >
                        <span className="text-[11px] font-semibold uppercase tracking-wider text-white/60">{date.toLocaleDateString(undefined, { weekday: 'short' })}</span>
                        <span className="text-2xl font-bold leading-tight tabular-nums">{date.getDate()}</span>
                        <span className="text-[11px] text-white/60">{date.toLocaleDateString(undefined, { month: 'short' })}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
              <p className="mt-2 text-sm text-white/70">
                {selectedDay &&
                  `${selectedDay.toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' })} · ${daySlots.length} time${daySlots.length === 1 ? '' : 's'}`}
              </p>

              {/* Times, grouped by part of day, as 48px+ tap targets. */}
              <div className="mt-3 space-y-4">
                {slotGroups.map((group) => (
                  <div key={group.label}>
                    <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-white/55">{group.label}</p>
                    <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
                      {group.slots.map((slot) => (
                        <button
                          key={slot}
                          type="button"
                          data-slot={slot}
                          onClick={() => {
                            setStart(slot);
                            setStep('details');
                          }}
                          className={`min-h-[48px] whitespace-nowrap rounded-xl border px-1 text-sm font-semibold tabular-nums transition-colors min-[360px]:text-[15px] ${
                            slot === start ? 'border-[#7b93ff] bg-[#7b93ff]/20' : 'border-white/15 hover:border-white/40 active:bg-white/10'
                          }`}
                        >
                          {timeLabel(slot)}
                        </button>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
              <p className="mt-4 text-xs text-white/55">Times shown in your time zone{timeZone ? ` (${timeZone})` : ''}.</p>
            </>
          )}
          {error && <p role="alert" className="mt-3 text-sm text-[#ffb4a2]">{error}</p>}
        </div>
      )}

      {step === 'details' && (
        <form onSubmit={submit} className="space-y-4">
          <div>
            <label htmlFor="bk-name" className="mb-1.5 block text-sm font-semibold">Name *</label>
            <input id="bk-name" required maxLength={120} autoComplete="name" value={details.name} onChange={(e) => setDetails({ ...details, name: e.target.value })} className={field} />
          </div>
          <div>
            <label htmlFor="bk-email" className="mb-1.5 block text-sm font-semibold">Email *</label>
            <input id="bk-email" type="email" required autoComplete="email" value={details.email} onChange={(e) => setDetails({ ...details, email: e.target.value })} className={field} />
          </div>
          <div>
            <label htmlFor="bk-phone" className="mb-1.5 block text-sm font-semibold">Phone</label>
            <input id="bk-phone" type="tel" autoComplete="tel" value={details.phone} onChange={(e) => setDetails({ ...details, phone: e.target.value })} className={field} />
          </div>
          <div>
            <label htmlFor="bk-notes" className="mb-1.5 block text-sm font-semibold">What would you like to cover?</label>
            <textarea id="bk-notes" rows={3} maxLength={1000} value={details.notes} onChange={(e) => setDetails({ ...details, notes: e.target.value })} className={field} />
          </div>
          {service.mocoin > 0 && methods && (
            <div className="space-y-2">
              <p className="text-sm font-semibold">Pay {formatMoCoin(service.mocoin)}{charge && ` (${charge.text})`} with</p>
              <MethodPicker methods={methods} value={payMethod} onChange={(method) => { setPayMethod(method); setError(null); }} />
            </div>
          )}
          {error && <p role="alert" className="text-sm text-[#ffb4a2]">{error}</p>}
          {service.mocoin > 0 && payMethod === 'paypal' && methods?.paypal ? (
            detailsValid ? (
              <PayPalButtons
                kind="order"
                clientId={methods.paypal.clientId}
                createOrder={async () => {
                  setError(null);
                  const response = await fetch('/api/booking', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ host: host.key, service: service.key, start, ...details, payment: 'paypal', currency: charge?.currency, expected: charge?.amount }),
                  });
                  const data = await response.json().catch(() => ({}));
                  if (!response.ok || !data.orderId) {
                    const message = data.error || "PayPal checkout couldn't be started.";
                    setError(message);
                    throw new Error(message);
                  }
                  bookingIdRef.current = data.bookingId;
                  return data.orderId as string;
                }}
                onApprove={async (orderId) => {
                  const response = await fetch('/api/booking/paypal', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ orderId, bookingId: bookingIdRef.current }),
                  });
                  const data = await response.json().catch(() => ({}));
                  if (!response.ok) {
                    setError(data.error || "The PayPal payment didn't go through.");
                    return;
                  }
                  setMeetLink(data.meetLink);
                  setStep('done');
                }}
                onError={(message) => setError(message)}
              />
            ) : (
              <p className="text-sm text-white/60">Add your name and email to pay with PayPal.</p>
            )
          ) : (
            <button type="submit" disabled={busy} className={primary}>
              {busy
                ? 'Booking…'
                : !service.mocoin
                  ? 'Confirm booking'
                  : payMethod === 'bitcoin'
                    ? 'Get the Bitcoin amount'
                    : `Continue to payment${charge ? ` · ${charge.text}` : ''}`}
            </button>
          )}
          <button type="button" onClick={() => setStep('time')} className="w-full text-sm text-white/70 hover:text-white">
            ← Pick another time
          </button>
        </form>
      )}

      <div hidden={step !== 'payment'}>
        <p className="mb-3 text-sm text-white/70">Your time is held for 30 minutes while you pay.</p>
        <div ref={mountRef} className="overflow-hidden rounded-2xl bg-white" />
      </div>

      {step === 'bitcoin' && quote && (
        <div>
          <BitcoinPayment
            quote={quote}
            note="Your time is held for 12 hours. Once the payment arrives we'll confirm by email with the calendar invite and Google Meet link. The amount and address are in your email too."
          />
          {onDone && (
            <button type="button" onClick={onDone} className="mt-4 w-full text-sm text-white/70 hover:text-white">
              Close
            </button>
          )}
        </div>
      )}

      {step === 'done' && (
        <div role="status">
          <p className="text-2xl font-semibold">You&apos;re booked 🎉</p>
          <p className="mt-3 text-white/80">
            {service.name} with {host.name}, {start && whenLabel(start)}.
          </p>
          <p className="mt-2 text-white/70">
            {meetLink ? (
              <>
                Join on Google Meet:{' '}
                <a href={meetLink} target="_blank" rel="noopener noreferrer" className="font-semibold text-[#9db0ff] underline">
                  {meetLink.replace('https://', '')}
                </a>
              </>
            ) : (
              'The Google Meet link will be in your confirmation email.'
            )}
          </p>
          <p className="mt-2 text-sm text-white/60">A confirmation with a calendar invite is on its way to {details.email}.</p>
          {onDone && (
            <button type="button" onClick={onDone} className={`${primary} mt-6`}>
              Done
            </button>
          )}
        </div>
      )}
    </div>
  );
}
