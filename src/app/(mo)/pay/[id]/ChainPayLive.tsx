'use client';

import { useEffect, useState } from 'react';

// Copies a value (address, amount, tag) and says so for a moment.
export function CopyButton({ value, label }: { value: string; label: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <button
      type="button"
      onClick={async () => {
        await navigator.clipboard?.writeText(value).catch(() => {});
        setCopied(true);
        setTimeout(() => setCopied(false), 1500);
      }}
      className="shrink-0 rounded-full border border-white/20 px-3 py-1 text-xs font-semibold text-white/80 hover:border-white/40"
      aria-label={`Copy ${label}`}
    >
      {copied ? 'Copied' : 'Copy'}
    </button>
  );
}

// Checks the chain every 8 seconds while the page is open, and shows the
// result. When it's paid, the button goes to the project's success page.
export function ChainPayLive({ paymentId, initial, successUrl }: { paymentId: string; initial: string; successUrl: string }) {
  const [status, setStatus] = useState(initial);
  useEffect(() => {
    if (status !== 'pending') return;
    let stopped = false;
    const check = async () => {
      try {
        const response = await fetch(`/api/payments/chain/${paymentId}`, { cache: 'no-store' });
        if (response.ok) {
          const data = await response.json();
          if (!stopped && data.status) setStatus(data.status);
        }
      } catch {}
    };
    const timer = setInterval(check, 8000);
    return () => {
      stopped = true;
      clearInterval(timer);
    };
  }, [paymentId, status]);

  if (status === 'paid') {
    return (
      <div role="status" className="mt-8 space-y-4" data-chain-status="paid">
        <p className="rounded-2xl bg-emerald-400/10 p-4 font-semibold text-emerald-300">Payment received. Thank you!</p>
        <a href={successUrl} className="block rounded-full bg-mo-gradient px-6 py-3 text-center font-semibold">Continue</a>
      </div>
    );
  }
  if (status === 'failed') {
    return <p role="status" data-chain-status="failed" className="mt-8 rounded-2xl bg-red-400/10 p-4 text-red-200">We received less than the amount shown. We&apos;ll be in touch to sort it out.</p>;
  }
  if (status !== 'pending') {
    return <p role="status" data-chain-status={status} className="mt-8 rounded-2xl bg-white/5 p-4 text-white/80">This payment is closed.</p>;
  }
  return (
    <p role="status" data-chain-status="pending" className="mt-6 flex items-center gap-3 text-sm text-white/70">
      <span className="relative flex h-2.5 w-2.5">
        <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-60" />
        <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-emerald-400" />
      </span>
      Waiting for your payment. This page updates by itself once it&apos;s on-chain.
    </p>
  );
}
