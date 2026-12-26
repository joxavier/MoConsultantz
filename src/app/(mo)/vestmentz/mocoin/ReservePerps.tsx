'use client'
import { useEffect, useState } from 'react';
import type { PerpAccount, PerpsResponse } from '@/lib/reservePerps';

// The reserve's live perp positions (Hyperliquid, traded through Phantom),
// refreshed every 10 seconds while the tab is open and the page is visible.
// Styled with the reserve's --sr-* theme variables.

const REFRESH_MS = 10_000;
const GREEN = '#16c784';
const RED = '#ea3943';

const usd = (value: number, digits = 2) =>
  new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', minimumFractionDigits: digits, maximumFractionDigits: digits }).format(value);
// No sign on amounts that round to $0.00.
const signedUsd = (value: number) => `${value >= 0.005 ? '+' : value <= -0.005 ? '−' : ''}${usd(Math.abs(value))}`;
const price = (value: number) =>
  new Intl.NumberFormat('en-US', { maximumFractionDigits: value >= 1000 ? 1 : value >= 1 ? 4 : 6 }).format(value);
const pnlColor = (value: number) => (value > 0 ? GREEN : value < 0 ? RED : 'var(--sr-muted)');
const percent = (value: number) => `${value > 0 ? '+' : ''}${(value * 100).toFixed(2)}%`;

// "xyz:OPENAI" → market "OPENAI" on the "xyz" builder market.
function marketName(market: string) {
  const [dex, name] = market.includes(':') ? market.split(':') : ['', market];
  return { name, dex };
}

function timeAgo(t: number) {
  const s = Math.max(0, Math.round((Date.now() - t) / 1000));
  if (s < 60) return `${s}s ago`;
  if (s < 3600) return `${Math.floor(s / 60)}m ago`;
  if (s < 86400) return `${Math.floor(s / 3600)}h ago`;
  return new Date(t).toLocaleDateString([], { month: 'short', day: 'numeric' });
}

function Stat({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="rounded-xl bg-[var(--sr-subtle)] px-4 py-3">
      <p className="text-xs font-medium text-[var(--sr-muted)]">{label}</p>
      <p className="mt-1 text-lg font-bold tabular-nums">{children}</p>
    </div>
  );
}

function Market({ market }: { market: string }) {
  const { name, dex } = marketName(market);
  return (
    <span className="font-bold">
      {name}
      {dex && <span className="ml-1.5 rounded bg-[var(--sr-pill)] px-1.5 py-0.5 align-middle text-[10px] font-semibold uppercase text-[var(--sr-muted)]">{dex}</span>}
    </span>
  );
}

function Side({ side, leverage, mode }: { side: 'long' | 'short'; leverage: number; mode: string }) {
  return (
    <span className="whitespace-nowrap text-xs font-semibold" style={{ color: side === 'long' ? GREEN : RED }}>
      {side === 'long' ? 'Long' : 'Short'} {leverage}× <span className="font-normal text-[var(--sr-muted)]">{mode}</span>
    </span>
  );
}

const TRADES_PREVIEW = 8;

export type PerpPart = 'summary' | 'positions' | 'trades';

function AccountView({ account, parts }: { account: PerpAccount; parts: PerpPart[] }) {
  const [allTrades, setAllTrades] = useState(false);
  const trades = allTrades ? account.recentFills : account.recentFills.slice(0, TRADES_PREVIEW);
  return (
    <div className="space-y-4">
      {parts.includes('summary') && (
      <section className="rounded-2xl border border-[var(--sr-line)] bg-[var(--sr-card)] p-4 shadow-sm sm:p-6">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h3 className="text-lg font-bold">{account.label}</h3>
          <a href={account.url} target="_blank" rel="noopener noreferrer" className="text-xs font-semibold text-[var(--sr-blue)] hover:underline">
            {account.address.slice(0, 6)}…{account.address.slice(-4)} on Hyperliquid ↗
          </a>
        </div>
        <div className="mt-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
          <Stat label="Account value">{usd(account.accountValue)}</Stat>
          <Stat label="Open positions">{usd(account.notional)}</Stat>
          <Stat label="Unrealized P&L">
            <span style={{ color: pnlColor(account.unrealizedPnl) }}>{signedUsd(account.unrealizedPnl)}</span>
          </Stat>
          <Stat label="Realized P&L (recent)">
            <span style={{ color: pnlColor(account.realizedPnl) }}>{signedUsd(account.realizedPnl)}</span>
          </Stat>
        </div>
      </section>
      )}

      {parts.includes('positions') && (
      <section className="overflow-hidden rounded-2xl border border-[var(--sr-line)] bg-[var(--sr-card)] shadow-sm">
        <h3 className="flex flex-wrap items-baseline justify-between gap-2 border-b border-[var(--sr-line)] px-4 py-3 text-sm font-bold sm:px-6">
          Perp positions
          <span className="text-xs font-normal text-[var(--sr-muted)]">{account.label}</span>
        </h3>
        {account.positions.length === 0 ? (
          <p className="px-4 py-8 text-center text-sm text-[var(--sr-muted)]">No open positions right now.</p>
        ) : (
          <>
            {/* Table on wider screens */}
            <div className="hidden overflow-x-auto md:block">
              <table className="w-full text-sm tabular-nums">
                <thead className="text-xs text-[var(--sr-muted)]">
                  <tr className="border-b border-[var(--sr-line)]">
                    <th className="px-6 py-2 text-left font-semibold">Market</th>
                    <th className="px-3 py-2 text-right font-semibold">Size</th>
                    <th className="px-3 py-2 text-right font-semibold">Value</th>
                    <th className="px-3 py-2 text-right font-semibold">Entry</th>
                    <th className="px-3 py-2 text-right font-semibold">Mark</th>
                    <th className="px-3 py-2 text-right font-semibold">P&L (ROE)</th>
                    <th className="px-3 py-2 text-right font-semibold">Liq. price</th>
                    <th className="px-6 py-2 text-right font-semibold">Margin</th>
                  </tr>
                </thead>
                <tbody>
                  {account.positions.map((p) => (
                    <tr key={p.market} data-position={p.market} className="border-b border-[var(--sr-line)] last:border-0">
                      <td className="px-6 py-3">
                        <Market market={p.market} />
                        <div className="mt-0.5"><Side side={p.side} leverage={p.leverage} mode={p.marginMode} /></div>
                      </td>
                      <td className="px-3 py-3 text-right">{p.size}</td>
                      <td className="px-3 py-3 text-right">{usd(p.value)}</td>
                      <td className="px-3 py-3 text-right">{price(p.entryPrice)}</td>
                      <td className="px-3 py-3 text-right">{price(p.markPrice)}</td>
                      <td className="px-3 py-3 text-right font-semibold" style={{ color: pnlColor(p.unrealizedPnl) }}>
                        {signedUsd(p.unrealizedPnl)} <span className="text-xs font-normal">({percent(p.returnOnEquity)})</span>
                      </td>
                      <td className="px-3 py-3 text-right">{p.liquidationPrice ? price(p.liquidationPrice) : '—'}</td>
                      <td className="px-6 py-3 text-right">{usd(p.marginUsed)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {/* Cards on phones */}
            <ul className="divide-y divide-[var(--sr-line)] md:hidden">
              {account.positions.map((p) => (
                <li key={p.market} data-position={p.market} className="px-4 py-3 text-sm tabular-nums">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <Market market={p.market} />
                      <div className="mt-0.5"><Side side={p.side} leverage={p.leverage} mode={p.marginMode} /></div>
                    </div>
                    <div className="text-right font-semibold" style={{ color: pnlColor(p.unrealizedPnl) }}>
                      {signedUsd(p.unrealizedPnl)}
                      <div className="text-xs font-normal">{percent(p.returnOnEquity)}</div>
                    </div>
                  </div>
                  <dl className="mt-2 grid grid-cols-3 gap-2 text-xs">
                    <div><dt className="text-[var(--sr-muted)]">Size</dt><dd>{p.size} · {usd(p.value)}</dd></div>
                    <div><dt className="text-[var(--sr-muted)]">Entry / Mark</dt><dd>{price(p.entryPrice)} / {price(p.markPrice)}</dd></div>
                    <div><dt className="text-[var(--sr-muted)]">Liq. price</dt><dd>{p.liquidationPrice ? price(p.liquidationPrice) : '—'}</dd></div>
                  </dl>
                </li>
              ))}
            </ul>
          </>
        )}
      </section>
      )}

      {parts.includes('trades') && (
      <section className="overflow-hidden rounded-2xl border border-[var(--sr-line)] bg-[var(--sr-card)] shadow-sm">
        <h3 className="border-b border-[var(--sr-line)] px-4 py-3 text-sm font-bold sm:px-6">Recent trades</h3>
        {account.recentFills.length === 0 ? (
          <p className="px-4 py-8 text-center text-sm text-[var(--sr-muted)]">No trades yet.</p>
        ) : (
          <ul className="divide-y divide-[var(--sr-line)]">
            {trades.map((f, i) => (
              <li key={`${f.time}-${i}`} className="flex items-center justify-between gap-3 px-4 py-2.5 text-sm tabular-nums sm:px-6">
                <div className="min-w-0">
                  <Market market={f.market} />
                  <span className="ml-2 text-xs font-semibold" style={{ color: /Long/.test(f.direction) === /Open/.test(f.direction) ? GREEN : RED }}>
                    {f.direction}
                  </span>
                  {f.liquidation && <span className="ml-1.5 rounded px-1.5 py-0.5 text-[10px] font-bold uppercase text-white" style={{ background: RED }}>Liquidated</span>}
                  <p className="text-xs text-[var(--sr-muted)]">
                    {f.size} @ {price(f.price)} · {timeAgo(f.time)}
                  </p>
                </div>
                <div className="shrink-0 text-right text-xs">
                  {f.closedPnl !== 0 && <p className="font-semibold" style={{ color: pnlColor(f.closedPnl) }}>{signedUsd(f.closedPnl)}</p>}
                  <p className="text-[var(--sr-muted)]">fee {usd(f.fee, 3)}</p>
                </div>
              </li>
            ))}
          </ul>
        )}
        {account.recentFills.length > TRADES_PREVIEW && (
          <button type="button" onClick={() => setAllTrades((open) => !open)} className="w-full border-t border-[var(--sr-line)] py-3 text-sm font-semibold text-[var(--sr-blue)]">
            {allTrades ? 'Show fewer' : `Show all ${account.recentFills.length} recent trades`}
          </button>
        )}
      </section>
      )}
    </div>
  );
}

// parts: which pieces to show; the reserve puts positions under Holdings and
// the account summary and recent trades under Overview.
export default function ReservePerps({ parts = ['summary', 'positions', 'trades'] }: { parts?: PerpPart[] }) {
  const [data, setData] = useState<PerpsResponse | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let cancelled = false;
    const load = () => {
      if (document.visibilityState === 'hidden') return;
      fetch('/api/treasury/perps', { cache: 'no-store' })
        .then((res) => (res.ok ? res.json() : Promise.reject(new Error(String(res.status)))))
        .then((next: PerpsResponse) => {
          if (cancelled) return;
          setData(next);
          setFailed(false);
        })
        .catch(() => !cancelled && setFailed(true));
    };
    load();
    const timer = setInterval(load, REFRESH_MS);
    document.addEventListener('visibilitychange', load);
    return () => {
      cancelled = true;
      clearInterval(timer);
      document.removeEventListener('visibilitychange', load);
    };
  }, []);

  if (!data) {
    return (
      <section className="rounded-2xl border border-[var(--sr-line)] bg-[var(--sr-card)] p-8 text-center text-sm text-[var(--sr-muted)] shadow-sm">
        {failed ? "Perp positions couldn't be loaded. Retrying…" : 'Loading live positions…'}
      </section>
    );
  }

  return (
    <div className="space-y-4" data-perps>
      <p className="flex items-center gap-2 text-xs text-[var(--sr-muted)]">
        <span className="inline-block h-2 w-2 animate-pulse rounded-full" style={{ background: failed || data.error ? '#eab308' : GREEN }} />
        Live from Hyperliquid · updated {new Date(data.updatedAt).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit', second: '2-digit' })}
        {data.error && ` · ${data.error}`}
      </p>
      {data.accounts.length === 0 ? (
        <section className="rounded-2xl border border-[var(--sr-line)] bg-[var(--sr-card)] p-8 text-center text-sm text-[var(--sr-muted)] shadow-sm">
          No perp accounts are being tracked.
        </section>
      ) : (
        data.accounts.map((account) => <AccountView key={account.address} account={account} parts={parts} />)
      )}
      <p className="text-xs leading-relaxed text-[var(--sr-muted)]">
        Perpetual futures traded through Phantom, which settles them on Hyperliquid. Realized P&amp;L and fees cover the most recent trades Hyperliquid reports. Leveraged positions can be liquidated; this is not investment advice.
      </p>
    </div>
  );
}
