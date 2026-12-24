'use client';

import { useEffect, useRef, useState } from 'react';
import type { StripeEmbeddedCheckout } from '@stripe/stripe-js';
import { getStripeJs } from '@/lib/stripeClient';
import {
  MAX_COUNT,
  MIN_AMOUNT,
  PERIOD_PRESETS,
  SERVICE_FEE,
  TIERS,
  formatUsd,
  periodLabel,
  validateOrder,
  type Interval,
  type TierKey,
} from '@/lib/mopass';
import { useMoSession } from '../../components/moId';
import { BitcoinPayment, MethodPicker, PayPalButtons, usePaymentMethods, type BitcoinQuote, type PaymentMethod } from '../../components/payments';

// MoPass checkout: the customer picks a tier, an amount (at least $300) and how
// often, sees the total with the $20 service fee, then pays in Stripe's
// embedded checkout without leaving the page. Rules live in src/lib/mopass.ts;
// the session is created by /api/mopass/checkout.


const UNITS: Interval[] = ['day', 'week', 'month', 'year'];

const fieldClass =
  'w-full rounded-lg border border-white/15 bg-black/50 px-4 py-3 text-white placeholder-gray-500 focus:border-[#3ca5de] focus:outline-none focus:ring-2 focus:ring-[#3ca5de]/30';
const pill = (active: boolean) =>
  `rounded-full border px-3 py-1.5 text-sm font-semibold transition-colors sm:px-4 sm:py-2 ${
    active ? 'border-[#3ca5de] bg-[#3ca5de]/20 text-white' : 'border-white/15 text-gray-300 hover:border-white/40'
  }`;

export default function MoPassCheckout() {
  const { session } = useMoSession();
  const [tier, setTier] = useState<TierKey>('pioneer');
  const [amount, setAmount] = useState(String(MIN_AMOUNT));
  const [preset, setPreset] = useState<string>('monthly');
  const [customCount, setCustomCount] = useState('1');
  const [customUnit, setCustomUnit] = useState<Interval>('month');
  const [wallet, setWallet] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [checkoutOpen, setCheckoutOpen] = useState(false);
  // Card (Stripe subscription), PayPal (subscription) or Bitcoin (one period).
  const methods = usePaymentMethods();
  const [payMethod, setPayMethod] = useState<PaymentMethod>('card');
  const [buyer, setBuyer] = useState({ name: '', email: '' });
  const [quote, setQuote] = useState<BitcoinQuote | null>(null);
  const [paypalDone, setPaypalDone] = useState(false);
  const checkoutRef = useRef<StripeEmbeddedCheckout | null>(null);
  const mountRef = useRef<HTMLDivElement>(null);

  // Prefill the MoCoin wallet from Mo ID, if signed in.
  useEffect(() => {
    if (session?.wallet) setWallet((current) => current || session.wallet || '');
  }, [session?.wallet]);

  useEffect(() => () => checkoutRef.current?.destroy(), []);

  const chosen = PERIOD_PRESETS.find((entry) => entry.key === preset);
  const interval: Interval = chosen ? chosen.interval : customUnit;
  const intervalCount = chosen ? chosen.count : Number(customCount);
  const order = { tier, amount: Number(amount), interval, intervalCount, wallet };
  const check = validateOrder(order);
  const amountNumber = Number(amount);
  const total = Number.isFinite(amountNumber) ? amountNumber + SERVICE_FEE : SERVICE_FEE;
  const period = Number.isInteger(intervalCount) && intervalCount > 0 ? periodLabel(interval, intervalCount) : '';

  const closeCheckout = () => {
    checkoutRef.current?.destroy();
    checkoutRef.current = null;
    setCheckoutOpen(false);
  };

  const startCheckout = async (event: React.FormEvent) => {
    event.preventDefault();
    if ('error' in check) {
      setError(check.error);
      return;
    }
    setBusy(true);
    setError(null);
    if (payMethod === 'bitcoin') {
      try {
        const response = await fetch('/api/mopass/bitcoin', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ ...order, ...buyer }),
        });
        const data = await response.json().catch(() => ({}));
        if (!response.ok) throw new Error(data.error || "We couldn't price that in Bitcoin.");
        setQuote(data.quote);
      } catch (err: any) {
        setError(err.message);
      } finally {
        setBusy(false);
      }
      return;
    }
    try {
      const stripe = await getStripeJs();
      if (!stripe) throw new Error("Stripe couldn't load. Check your connection and try again.");
      const fetchClientSecret = async () => {
        const response = await fetch('/api/mopass/checkout', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(order),
        });
        const data = await response.json().catch(() => ({}));
        if (!response.ok || !data.clientSecret) throw new Error(data.error || "Checkout couldn't be started. Please try again.");
        return data.clientSecret as string;
      };
      // Ask for the session first, so a rejected order shows its message here
      // instead of a blank checkout.
      const clientSecret = await fetchClientSecret();
      checkoutRef.current?.destroy();
      const checkout = await stripe.initEmbeddedCheckout({ fetchClientSecret: async () => clientSecret });
      checkoutRef.current = checkout;
      setCheckoutOpen(true);
      requestAnimationFrame(() => {
        if (mountRef.current) {
          checkout.mount(mountRef.current);
          mountRef.current.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }
      });
    } catch (err: any) {
      setError(err?.message || "Checkout couldn't be started. Please try again.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mx-auto mt-6 max-w-2xl text-left" style={{ fontFamily: 'Inter, ui-sans-serif, system-ui, sans-serif' }}>
      {quote && (
        <div className="space-y-3">
          <BitcoinPayment quote={quote} note="We'll email you when the payment arrives, and your MoCoin goes to the wallet you gave. The amount and address are in your email too." />
          <button type="button" onClick={() => setQuote(null)} className="text-sm font-semibold text-[#3ca5de]">
            ← Back
          </button>
        </div>
      )}

      {paypalDone && (
        <div role="status" className="rounded-2xl border border-emerald-400/40 bg-emerald-400/10 p-6 text-center">
          <p className="text-xl font-bold text-white">You&apos;re stacking 💎</p>
          <p className="mt-2 text-gray-300">Your MoPass PayPal subscription is active. PayPal has emailed your receipt; manage or cancel it in your PayPal account.</p>
        </div>
      )}

      {!checkoutOpen && !quote && !paypalDone && (
        <form onSubmit={startCheckout} noValidate className="space-y-6 rounded-2xl border border-white/10 bg-black/40 p-4 sm:p-7">
          <fieldset>
            <legend className="mb-3 text-sm font-semibold text-gray-200">MoPass tier</legend>
            <div className="grid gap-2 sm:grid-cols-3">
              {TIERS.map((entry) => (
                <button
                  key={entry.key}
                  type="button"
                  onClick={() => setTier(entry.key)}
                  aria-pressed={tier === entry.key}
                  className={`rounded-xl border px-4 py-3 text-left transition-colors ${
                    tier === entry.key ? 'border-[#3ca5de] bg-[#3ca5de]/15' : 'border-white/15 hover:border-white/40'
                  }`}
                >
                  <span className="block font-bold text-white">{entry.name}</span>
                  <span className="block text-xs text-gray-400">Unlocks at {entry.requirement}</span>
                </button>
              ))}
            </div>
          </fieldset>

          <div>
            <label htmlFor="mopass-amount" className="mb-2 block text-sm font-semibold text-gray-200">
              Amount per purchase (USD)
            </label>
            <div className="relative">
              <span className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-gray-400">$</span>
              <input
                id="mopass-amount"
                type="number"
                inputMode="decimal"
                min={MIN_AMOUNT}
                step="0.01"
                required
                value={amount}
                onChange={(event) => setAmount(event.target.value)}
                className={`${fieldClass} pl-8 text-lg font-semibold tabular-nums`}
              />
            </div>
            <p className="mt-1 text-xs text-gray-400">Minimum {formatUsd(MIN_AMOUNT)}.</p>
          </div>

          <fieldset>
            <legend className="mb-3 text-sm font-semibold text-gray-200">How often</legend>
            <div className="flex flex-wrap gap-2">
              {PERIOD_PRESETS.map((entry) => (
                <button key={entry.key} type="button" onClick={() => setPreset(entry.key)} aria-pressed={preset === entry.key} className={pill(preset === entry.key)}>
                  {entry.label}
                </button>
              ))}
              <button type="button" onClick={() => setPreset('custom')} aria-pressed={preset === 'custom'} className={pill(preset === 'custom')}>
                Custom
              </button>
            </div>
            {preset === 'custom' && (
              <div className="mt-3 flex items-center gap-2">
                <span className="text-sm text-gray-300">Every</span>
                <input
                  type="number"
                  inputMode="numeric"
                  aria-label="Number of periods"
                  min={1}
                  max={MAX_COUNT[customUnit]}
                  step={1}
                  value={customCount}
                  onChange={(event) => setCustomCount(event.target.value)}
                  className={`${fieldClass.replace('w-full ', '')} w-20 shrink-0 text-center`}
                />
                <select aria-label="Period" value={customUnit} onChange={(event) => setCustomUnit(event.target.value as Interval)} className={`${fieldClass.replace('w-full ', '')} min-w-0 flex-1 sm:max-w-[10rem]`}>
                  {UNITS.map((unit) => (
                    <option key={unit} value={unit}>
                      {Number(customCount) === 1 ? unit : `${unit}s`}
                    </option>
                  ))}
                </select>
              </div>
            )}
          </fieldset>

          <div>
            <label htmlFor="mopass-wallet" className="mb-2 block text-sm font-semibold text-gray-200">
              Solana wallet for your MoCoin <span className="font-normal text-gray-400">(optional)</span>
            </label>
            <input
              id="mopass-wallet"
              type="text"
              autoComplete="off"
              spellCheck={false}
              placeholder="Your Phantom or Solflare address"
              value={wallet}
              onChange={(event) => setWallet(event.target.value)}
              className={`${fieldClass} font-mono text-sm`}
            />
            {session?.wallet && wallet === session.wallet && <p className="mt-1 text-xs text-gray-400">Filled in from your Mo ID sign-in.</p>}
          </div>

          <dl className="space-y-2 rounded-xl bg-white/5 p-4 text-sm">
            <div className="flex justify-between text-gray-300">
              <dt>MoCoin purchase</dt>
              <dd className="tabular-nums">{Number.isFinite(amountNumber) ? formatUsd(amountNumber) : '—'}</dd>
            </div>
            <div className="flex justify-between text-gray-300">
              <dt>Service fee</dt>
              <dd className="tabular-nums">{formatUsd(SERVICE_FEE)}</dd>
            </div>
            <div className="flex justify-between border-t border-white/10 pt-2 text-base font-bold text-white">
              <dt>Total {period}</dt>
              <dd className="tabular-nums">{formatUsd(total)}</dd>
            </div>
          </dl>

          {methods && (
            <div className="space-y-2">
              <p className="text-sm font-semibold text-gray-200">Pay with</p>
              <MethodPicker methods={methods} value={payMethod} onChange={(method) => { setPayMethod(method); setError(null); }} />
            </div>
          )}

          {payMethod === 'bitcoin' && (
            <div className="grid gap-3 sm:grid-cols-2">
              <input aria-label="Your name" placeholder="Your name" value={buyer.name} onChange={(e) => setBuyer({ ...buyer, name: e.target.value })} className={fieldClass} />
              <input aria-label="Your email" type="email" placeholder="Email for your receipt" value={buyer.email} onChange={(e) => setBuyer({ ...buyer, email: e.target.value })} className={fieldClass} />
            </div>
          )}

          {error && (
            <p role="alert" className="text-sm text-red-300">
              {error}
            </p>
          )}

          {payMethod === 'paypal' && methods?.paypal ? (
            'error' in check ? (
              <p className="text-sm text-gray-400">{check.error}</p>
            ) : (
              <PayPalButtons
                kind="subscription"
                clientId={methods.paypal.clientId}
                createSubscription={async (actions) => {
                  setError(null);
                  const response = await fetch('/api/mopass/paypal', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(order) });
                  const data = await response.json().catch(() => ({}));
                  if (!response.ok || !data.planId) {
                    setError(data.error || "PayPal checkout couldn't be started.");
                    throw new Error(data.error || 'PayPal plan failed');
                  }
                  return actions.subscription.create({ plan_id: data.planId, custom_id: data.customId });
                }}
                onApprove={async (subscriptionId) => {
                  const response = await fetch('/api/mopass/paypal/approve', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ subscriptionId }) });
                  const data = await response.json().catch(() => ({}));
                  if (!response.ok) setError(data.error || "We couldn't confirm the PayPal subscription.");
                  else setPaypalDone(true);
                }}
                onError={(message) => setError(message)}
              />
            )
          ) : (
            <button
              type="submit"
              disabled={busy}
              className="w-full rounded-full bg-gradient-to-r from-[#3ca5de] to-[#8743f7] px-6 py-4 text-lg font-bold text-white transition-transform hover:scale-[1.02] disabled:opacity-60"
            >
              {busy ? 'Working…' : payMethod === 'bitcoin' ? `Get the Bitcoin amount · ${formatUsd(total)}` : `Continue to checkout · ${formatUsd(total)} ${period}`}
            </button>
          )}
          <p className="text-center text-xs text-gray-400">
            {payMethod === 'bitcoin'
              ? 'Bitcoin covers one period; buy again any time. Not financial advice.'
              : `Recurring until you cancel. Secure payment by ${payMethod === 'paypal' ? 'PayPal' : 'Stripe'}. Not financial advice.`}
          </p>
        </form>
      )}

      <div hidden={!checkoutOpen}>
        <button type="button" onClick={closeCheckout} className="mb-3 text-sm font-semibold text-[#3ca5de]">
          ← Change amount or period
        </button>
        <div ref={mountRef} className="overflow-hidden rounded-2xl bg-white" />
      </div>
    </div>
  );
}
