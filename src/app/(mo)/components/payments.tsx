'use client';

import { useEffect, useRef, useState } from 'react';

// Payment pieces shared by bookings and MoPass: which methods are on
// (/api/payments/methods), PayPal's buttons, and the Bitcoin payment panel.

export type PaymentMethod = 'card' | 'paypal' | 'bitcoin';
export type Methods = { card: boolean; paypal: false | { clientId: string }; bitcoin: boolean };

export function usePaymentMethods() {
  const [methods, setMethods] = useState<Methods | null>(null);
  useEffect(() => {
    let cancelled = false;
    fetch('/api/payments/methods', { cache: 'no-store' })
      .then((response) => (response.ok ? response.json() : null))
      .then((data) => !cancelled && setMethods(data || { card: true, paypal: false, bitcoin: false }))
      .catch(() => !cancelled && setMethods({ card: true, paypal: false, bitcoin: false }));
    return () => {
      cancelled = true;
    };
  }, []);
  return methods;
}

const LABELS: Record<PaymentMethod, string> = { card: 'Card', paypal: 'PayPal', bitcoin: 'Bitcoin' };

export function MethodPicker({ methods, value, onChange }: { methods: Methods; value: PaymentMethod; onChange: (method: PaymentMethod) => void }) {
  const available = (['card', 'paypal', 'bitcoin'] as PaymentMethod[]).filter((method) => Boolean(methods[method]));
  if (available.length < 2) return null;
  return (
    <div role="radiogroup" aria-label="Payment method" className="grid grid-cols-3 gap-2">
      {available.map((method) => (
        <button
          key={method}
          type="button"
          role="radio"
          aria-checked={value === method}
          onClick={() => onChange(method)}
          className={`rounded-xl border px-3 py-2.5 text-sm font-semibold transition-colors ${value === method ? 'border-[#7b93ff] bg-[#7b93ff]/15 text-white' : 'border-white/15 text-white/80 hover:border-white/40'}`}
        >
          {method === 'bitcoin' ? '₿ ' : ''}
          {LABELS[method]}
        </button>
      ))}
    </div>
  );
}

// ---------- PayPal ----------

const sdkLoads = new Map<string, Promise<any>>();

// PayPal's SDK, once per configuration (orders and subscriptions need
// different query parameters).
function loadPayPal(clientId: string, intent: 'capture' | 'subscription') {
  const params = intent === 'subscription' ? 'vault=true&intent=subscription' : 'intent=capture&currency=USD';
  const src = `https://www.paypal.com/sdk/js?client-id=${encodeURIComponent(clientId)}&${params}&components=buttons&disable-funding=credit`;
  if (!sdkLoads.has(src)) {
    sdkLoads.set(
      src,
      new Promise((resolve, reject) => {
        const script = document.createElement('script');
        script.src = src;
        script.async = true;
        script.dataset.namespace = `paypal_${intent}`;
        script.onload = () => resolve((window as any)[`paypal_${intent}`]);
        script.onerror = () => {
          sdkLoads.delete(src);
          reject(new Error("PayPal couldn't load. Check your connection or try another payment method."));
        };
        document.body.appendChild(script);
      }),
    );
  }
  return sdkLoads.get(src)!;
}

type PayPalProps =
  | { clientId: string; kind: 'order'; createOrder: () => Promise<string>; onApprove: (orderId: string) => Promise<void>; onError: (message: string) => void }
  | { clientId: string; kind: 'subscription'; createSubscription: (actions: any) => Promise<string>; onApprove: (subscriptionId: string) => Promise<void>; onError: (message: string) => void };

export function PayPalButtons(props: PayPalProps) {
  const ref = useRef<HTMLDivElement>(null);
  const propsRef = useRef(props);
  propsRef.current = props;
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let buttons: any;
    let cancelled = false;
    loadPayPal(props.clientId, props.kind === 'subscription' ? 'subscription' : 'capture')
      .then((paypal) => {
        if (cancelled || !ref.current || !paypal) return;
        const handlers =
          propsRef.current.kind === 'order'
            ? {
                createOrder: () => (propsRef.current as any).createOrder(),
                onApprove: (data: any) => propsRef.current.onApprove(data.orderID),
              }
            : {
                createSubscription: (_data: any, actions: any) => (propsRef.current as any).createSubscription(actions),
                onApprove: (data: any) => propsRef.current.onApprove(data.subscriptionID),
              };
        buttons = paypal.Buttons({
          style: { layout: 'vertical', color: 'gold', shape: 'pill', label: props.kind === 'subscription' ? 'subscribe' : 'pay' },
          ...handlers,
          onError: (error: any) => propsRef.current.onError(error?.message || 'PayPal ran into a problem. Please try again.'),
        });
        return buttons.render(ref.current);
      })
      .catch((error) => !cancelled && propsRef.current.onError(error.message))
      .finally(() => !cancelled && setLoading(false));
    return () => {
      cancelled = true;
      buttons?.close?.();
    };
  }, [props.clientId, props.kind]);

  return (
    <div>
      {loading && <p className="py-3 text-center text-sm text-white/60">Loading PayPal…</p>}
      <div ref={ref} className="rounded-2xl bg-white p-3" hidden={loading} />
    </div>
  );
}

// ---------- Bitcoin ----------

export type BitcoinQuote = { address: string; btc: string; usd: number; priceUsd: number; uri: string; expiresAt: string };

function CopyButton({ value, label }: { value: string; label: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <button
      type="button"
      onClick={() => navigator.clipboard?.writeText(value).then(() => {
        setCopied(true);
        setTimeout(() => setCopied(false), 1500);
      })}
      className="shrink-0 rounded-lg border border-white/20 px-3 py-1.5 text-xs font-semibold hover:border-white/50"
    >
      {copied ? 'Copied' : label}
    </button>
  );
}

export function BitcoinPayment({ quote, note }: { quote: BitcoinQuote; note: string }) {
  const expires = new Date(quote.expiresAt).toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' });
  return (
    <div className="space-y-4 rounded-2xl border border-[#f7931a]/40 bg-[#f7931a]/10 p-5">
      <div>
        <p className="text-sm text-white/70">Send exactly</p>
        <div className="mt-1 flex items-center justify-between gap-3">
          <p className="font-mono text-2xl font-semibold tabular-nums">{quote.btc} BTC</p>
          <CopyButton value={quote.btc} label="Copy amount" />
        </div>
        <p className="text-xs text-white/60">
          US${quote.usd.toLocaleString('en-US')} at US${Math.round(quote.priceUsd).toLocaleString('en-US')}/BTC. Price good until {expires}.
        </p>
      </div>
      <div>
        <p className="text-sm text-white/70">To this address</p>
        <div className="mt-1 flex items-start justify-between gap-3">
          <p className="break-all font-mono text-sm">{quote.address}</p>
          <CopyButton value={quote.address} label="Copy" />
        </div>
      </div>
      <a href={quote.uri} className="block rounded-full bg-[#f7931a] px-5 py-3 text-center font-semibold text-black">
        Open in my wallet
      </a>
      <p className="text-sm text-white/75">{note}</p>
    </div>
  );
}
