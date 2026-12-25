'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { CHAIN_LABELS, WalletSignInButton, isHolder, shortAddress, signOutOfMo, useMoSession, type WalletChain } from '../components/moId';

const ALL_CHAINS: WalletChain[] = ['solana', 'sui', 'xrp'];

// The interactive parts of the home page: Mo ID sign-in (formerly MoOS),
// and live MoCoin figures.

export function MoIdCard() {
  const { session, loading } = useMoSession();

  return (
    <div className="rounded-3xl border border-[var(--h-line)] bg-white p-6 sm:p-8">
      <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[var(--h-muted)]">Mo ID</p>
      {loading ? (
        <p className="mt-3 text-[var(--h-muted)]">Checking your sign-in…</p>
      ) : session?.signedIn ? (
        <>
          <h3 className="font-display mt-2 text-2xl font-semibold">You&apos;re signed in</h3>
          <ul className="mt-4 space-y-1 text-sm text-[var(--h-muted)]">
            {ALL_CHAINS.map((chain) => {
              const address = session.wallets?.[chain] ?? (chain === 'solana' ? session.wallet : null);
              if (!address) return null;
              return (
                <li key={chain}>
                  {CHAIN_LABELS[chain].name} <span className="font-medium text-[var(--h-ink)]">{shortAddress(address)}</span>
                  {chain === 'solana' && (isHolder(session) ? ' · MoCoin holder' : ' · no MoCoin yet')}
                </li>
              );
            })}
            {session.ankAccount && <li>Ank: <span className="font-medium text-[var(--h-ink)]">{session.ankAccount}</span></li>}
          </ul>
          <div className="mt-5 flex flex-wrap items-center gap-4 text-sm font-semibold">
            <WalletSignInButton chains={ALL_CHAINS} label="Link another wallet" className="text-[var(--h-accent)]" errorClassName="mt-2 text-sm text-red-600" />
            <button type="button" onClick={() => signOutOfMo()} className="text-[var(--h-muted)] hover:text-[var(--h-ink)]">
              Sign out everywhere
            </button>
          </div>
        </>
      ) : (
        <>
          <h3 className="font-display mt-2 text-2xl font-semibold">One sign-in for every Mo app</h3>
          <p className="mt-2 text-sm leading-relaxed text-[var(--h-muted)]">
            Sign in with a Solana, Sui or XRP Ledger wallet. It&apos;s a signature, not a transaction, and it works across Mo and Blot.
          </p>
          <div className="mt-5">
            <WalletSignInButton
              chains={ALL_CHAINS}
              label="Sign in with your wallet"
              className="rounded-full bg-mo-gradient px-6 py-3 text-sm font-semibold text-white transition-opacity hover:opacity-90 disabled:opacity-60"
              errorClassName="mt-2 text-sm text-red-600"
            />
          </div>
          <a href="https://ank.modevz.ca/signin" className="mt-4 inline-block text-sm text-[var(--h-muted)] underline underline-offset-4 hover:text-[var(--h-ink)]">
            Have an Ank account? Sign in with email
          </a>
        </>
      )}
    </div>
  );
}

type Market = { priceUsd: number | null; marketCap: number | null; liquidity: number | null; volume24h: number | null };

const compactUsd = (value: number | null | undefined) =>
  value == null || !Number.isFinite(value)
    ? '—'
    : new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', notation: 'compact', maximumFractionDigits: 2 }).format(value);

const priceUsd = (value: number | null | undefined) => {
  if (value == null || !Number.isFinite(value)) return '—';
  const digits = value >= 1 ? 2 : Math.min(10, Math.max(4, 2 - Math.floor(Math.log10(value)) + 2));
  return `$${value.toLocaleString('en-US', { maximumFractionDigits: digits })}`;
};

export function MoCoinStats() {
  const [market, setMarket] = useState<Market | null>(null);
  const [change, setChange] = useState<number | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let cancelled = false;
    fetch('/api/market-data', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ symbols: ['MOCOIN'], baseCurrency: 'USD' }) })
      .then((response) => (response.ok ? response.json() : Promise.reject()))
      .then((data) => {
        if (cancelled) return;
        if (!data?.MOCOIN?.market) throw new Error();
        setMarket(data.MOCOIN.market);
        setChange(typeof data.MOCOIN.change1d === 'number' ? data.MOCOIN.change1d : null);
      })
      .catch(() => !cancelled && setFailed(true));
    return () => {
      cancelled = true;
    };
  }, []);

  const stats = [
    { label: 'MoCoin price', value: priceUsd(market?.priceUsd) },
    { label: 'Market cap', value: compactUsd(market?.marketCap) },
    { label: 'Liquidity', value: compactUsd(market?.liquidity) },
    { label: '24h volume', value: compactUsd(market?.volume24h) },
  ];

  return (
    <div>
      <dl className="grid grid-cols-2 gap-x-6 gap-y-8 lg:grid-cols-4">
        {stats.map((stat) => (
          <div key={stat.label}>
            <dt className="text-sm text-white/60">{stat.label}</dt>
            <dd className="font-display mt-1 text-3xl font-semibold tabular-nums sm:text-4xl">{market || failed ? stat.value : '…'}</dd>
          </div>
        ))}
      </dl>
      {change != null && (
        <p className={`mt-4 text-sm font-semibold ${change >= 0 ? 'text-emerald-300' : 'text-rose-300'}`}>
          {change >= 0 ? '▲' : '▼'} {Math.abs(change).toFixed(2)}% in the last 24 hours
        </p>
      )}
      {failed && <p className="mt-4 text-sm text-white/60">Live figures are unavailable right now.</p>}
      <div className="mt-8 flex flex-wrap gap-3">
        <Link href="/vestmentz/mocoin" className="rounded-full bg-white px-6 py-3 text-sm font-semibold text-[var(--h-ink)] transition-opacity hover:opacity-85">
          About MoCoin
        </Link>
        <Link href="/vestmentz/mocoin/strategicReserve" className="rounded-full border border-white/40 px-6 py-3 text-sm font-semibold text-white hover:bg-white/10">
          Strategic Reserve
        </Link>
        <Link href="/vestmentz/mocoin#MoPass" className="rounded-full border border-white/40 px-6 py-3 text-sm font-semibold text-white hover:bg-white/10">
          Start MoPass
        </Link>
      </div>
    </div>
  );
}
