"use client";
import React, { useCallback, useEffect, useState } from "react";
import type { AuditReport, Trade } from "@/lib/reserveTrades";

// Admin page for the Strategic Reserve's audit and trade ledger. Everything
// goes through the admin API with the platform admin key, which stays in this
// browser tab only (sessionStorage).
const KEY_STORE = "mo-admin-key";
const yearEnd = () => {
  const now = new Date();
  return `${now.getMonth() === 0 && now.getDate() < 15 ? now.getFullYear() - 1 : now.getFullYear()}-12-31`;
};
const usd = (value: number | null) => (value == null ? "—" : new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 2 }).format(value));
const qty = (value: number | null) => (value == null ? "—" : Number(value.toFixed(8)).toLocaleString("en-US", { maximumFractionDigits: 8 }));
const STATUS: Record<string, string> = {
  reconciled: "bg-emerald-400/15 text-emerald-300",
  "on-chain verified": "bg-emerald-400/15 text-emerald-300",
  "not held": "bg-white/10 text-gray-400",
  mismatch: "bg-red-400/15 text-red-300",
  "no record": "bg-amber-400/15 text-amber-300",
  "needs valuation": "bg-amber-400/15 text-amber-300",
};
const EMPTY_TRADE = { date: new Date().toISOString().slice(0, 10), symbol: "", side: "buy", quantity: "", price: "", currency: "USD", fees: "", venue: "", reference: "", evidenceUrl: "", note: "" };

export default function ReserveAudit() {
  const [key, setKey] = useState("");
  const [keyInput, setKeyInput] = useState("");
  const [asOf, setAsOf] = useState(yearEnd());
  const [report, setReport] = useState<AuditReport | null>(null);
  const [trades, setTrades] = useState<Trade[]>([]);
  const [saved, setSaved] = useState<{ id: string; asOf: string; generatedAt: string; valueUsd: number; open: number; ready: boolean }[]>([]);
  const [form, setForm] = useState(EMPTY_TRADE);
  const [busy, setBusy] = useState("");
  const [message, setMessage] = useState<{ text: string; error?: boolean; details?: string[] } | null>(null);

  useEffect(() => setKey(sessionStorage.getItem(KEY_STORE) || ""), []);

  const api = useCallback(
    async (path: string, init?: RequestInit) => {
      const response = await fetch(path, { ...init, headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json", ...(init?.headers || {}) } });
      const body = await response.json().catch(() => ({}));
      if (response.status === 401) {
        sessionStorage.removeItem(KEY_STORE);
        setKey("");
      }
      if (!response.ok) throw Object.assign(new Error(body.error || `Request failed (${response.status})`), { details: body.errors });
      return body;
    },
    [key]
  );

  const run = async (label: string, action: () => Promise<string | void>) => {
    setBusy(label);
    setMessage(null);
    try {
      const text = await action();
      if (text) setMessage({ text });
    } catch (error: any) {
      setMessage({ text: error.message, error: true, details: error.details });
    } finally {
      setBusy("");
    }
  };

  const refresh = useCallback(async () => {
    const [audit, ledger, audits] = await Promise.all([
      api(`/api/platform/admin/reserve/audit?asOf=${asOf}`),
      api(`/api/platform/admin/reserve/trades?upTo=${asOf}`),
      api(`/api/platform/admin/reserve/audit?saved=1`),
    ]);
    setReport(audit.report);
    setTrades(ledger.trades);
    setSaved(audits.audits);
  }, [api, asOf]);

  useEffect(() => {
    if (key) run("Loading", refresh);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, asOf]);

  const download = async (path: string, name: string) =>
    run("Downloading", async () => {
      const response = await fetch(path, { headers: { Authorization: `Bearer ${key}` } });
      if (!response.ok) throw new Error(`Download failed (${response.status})`);
      const url = URL.createObjectURL(await response.blob());
      const link = Object.assign(document.createElement("a"), { href: url, download: name });
      link.click();
      URL.revokeObjectURL(url);
    });

  if (!key) {
    return (
      <div className="min-h-screen bg-[#05070d]">
      <main className="mx-auto max-w-md px-4 pb-20 pt-32 text-white">
        <h1 className="text-2xl font-bold">Reserve audit</h1>
        <p className="mt-2 text-sm text-gray-400">Enter the platform admin key. It stays in this tab only.</p>
        <form
          className="mt-4 flex gap-2"
          onSubmit={(event) => {
            event.preventDefault();
            sessionStorage.setItem(KEY_STORE, keyInput.trim());
            setKey(keyInput.trim());
          }}
        >
          <input type="password" value={keyInput} onChange={(event) => setKeyInput(event.target.value)} placeholder="Admin key" className="min-w-0 flex-1 rounded-lg border border-white/15 bg-black/40 px-3 py-2 text-sm" />
          <button className="rounded-lg bg-[#3ca5de] px-4 py-2 text-sm font-semibold">Open</button>
        </form>
      </main>
      </div>
    );
  }

  const input = "rounded-md border border-white/15 bg-black/40 px-2 py-1.5 text-sm text-white";
  return (
    <div className="min-h-screen bg-[#05070d]">
    <main className="mx-auto max-w-6xl px-4 pb-20 pt-28 text-white sm:px-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold sm:text-3xl">Reserve audit</h1>
          <p className="text-sm text-gray-400">Every asset reconciled against the trade ledger, as of a date.</p>
        </div>
        <div className="flex flex-wrap items-center gap-2 text-sm">
          <label htmlFor="as-of" className="text-gray-400">As of</label>
          <input id="as-of" type="date" value={asOf} onChange={(event) => setAsOf(event.target.value)} className={input} />
          <button onClick={() => run("Saving", async () => { const r = await api("/api/platform/admin/reserve/audit", { method: "POST", body: JSON.stringify({ asOf }) }); await refresh(); return `Audit saved (${r.id}).`; })} disabled={!!busy} className="rounded-md bg-[#3ca5de] px-3 py-1.5 font-semibold disabled:opacity-50">Save audit record</button>
          <button onClick={() => download(`/api/platform/admin/reserve/audit?asOf=${asOf}&format=csv`, `reserve-audit-${asOf}.csv`)} className="rounded-md border border-white/20 px-3 py-1.5">Audit CSV</button>
          <button onClick={() => { sessionStorage.removeItem(KEY_STORE); setKey(""); }} className="text-gray-400 hover:text-white">Sign out</button>
        </div>
      </div>

      {(busy || message) && (
        <div className={`mt-4 rounded-lg px-3 py-2 text-sm ${message?.error ? "bg-red-500/15 text-red-200" : "bg-white/5 text-gray-200"}`}>
          {busy ? `${busy}…` : message?.text}
          {message?.details && <ul className="mt-1 list-disc pl-5 text-xs">{message.details.map((detail) => <li key={detail}>{detail}</li>)}</ul>}
        </div>
      )}

      {report && (
        <section className="mt-6">
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            {[
              { label: "Reserve value", value: usd(report.totals.valueUsd) },
              { label: "Trades on record", value: report.totals.trades.toLocaleString() },
              { label: "Without evidence", value: report.totals.missingEvidence.toLocaleString() },
              { label: report.ready ? "Audit" : "Open items", value: report.ready ? "Ready ✓" : String(report.totals.open) },
            ].map((stat) => (
              <div key={stat.label} className="rounded-xl border border-white/10 bg-white/[0.04] px-3 py-2">
                <p className="text-xs text-gray-400">{stat.label}</p>
                <p className="text-xl font-bold tabular-nums">{stat.value}</p>
              </div>
            ))}
          </div>
          <div className="mt-3 overflow-x-auto rounded-xl border border-white/10">
            <table className="w-full min-w-[760px] text-left text-sm">
              <thead className="bg-white/5 text-xs text-gray-400">
                <tr>{["Asset", "Holdings", "Trades add up to", "Trades", "Value", "Status", "To do"].map((h) => <th key={h} className="px-3 py-2 font-semibold">{h}</th>)}</tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {report.lines.map((line) => (
                  <tr key={line.symbol}>
                    <td className="px-3 py-2"><span className="font-semibold">{line.symbol}</span><span className="block text-xs text-gray-500">{line.name}</span></td>
                    <td className="px-3 py-2 tabular-nums">{qty(line.recordedQuantity)}</td>
                    <td className="px-3 py-2 tabular-nums">{line.trades ? qty(line.ledgerQuantity) : "—"}</td>
                    <td className="px-3 py-2 tabular-nums">{line.trades}{line.missingEvidence ? <span className="text-amber-300"> ({line.missingEvidence} no evidence)</span> : null}</td>
                    <td className="px-3 py-2 tabular-nums">{usd(line.valueUsd)}</td>
                    <td className="px-3 py-2"><span className={`whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-semibold ${STATUS[line.status] || ""}`}>{line.status}</span></td>
                    <td className="px-3 py-2 text-xs text-gray-300">{line.issue}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {report.perps.length > 0 && (
            <p className="mt-2 text-xs text-gray-400">Hyperliquid fills on record: {report.perps.map((p) => `${p.symbol.slice(3)} ${p.fills}`).join(" · ")}</p>
          )}
          <p className="mt-1 text-xs text-gray-500">Holdings from {report.holdingsSource} (as of {report.holdingsAsOf || "—"}). Generated {new Date(report.generatedAt).toLocaleString()}.</p>
        </section>
      )}

      <section className="mt-8 grid gap-4 lg:grid-cols-2">
        <form
          className="rounded-xl border border-white/10 bg-white/[0.03] p-4"
          onSubmit={(event) => {
            event.preventDefault();
            run("Saving trade", async () => {
              await api("/api/platform/admin/reserve/trades", { method: "POST", body: JSON.stringify({ trade: form }) });
              setForm({ ...EMPTY_TRADE, date: form.date, venue: form.venue, currency: form.currency });
              await refresh();
              return "Trade saved.";
            });
          }}
        >
          <h2 className="font-bold">Add a buy or sell</h2>
          <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3">
            <input type="date" required value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} className={input} aria-label="Date" />
            <input required placeholder="Symbol (e.g. SQQQ)" value={form.symbol} onChange={(e) => setForm({ ...form, symbol: e.target.value })} className={input} />
            <select value={form.side} onChange={(e) => setForm({ ...form, side: e.target.value })} className={input} aria-label="Side">
              {["buy", "sell", "deposit", "withdraw"].map((side) => <option key={side}>{side}</option>)}
            </select>
            <input required inputMode="decimal" placeholder="Quantity" value={form.quantity} onChange={(e) => setForm({ ...form, quantity: e.target.value })} className={input} />
            <input inputMode="decimal" placeholder="Price per unit" value={form.price} onChange={(e) => setForm({ ...form, price: e.target.value })} className={input} />
            <select value={form.currency} onChange={(e) => setForm({ ...form, currency: e.target.value })} className={input} aria-label="Currency"><option>USD</option><option>CAD</option></select>
            <input inputMode="decimal" placeholder="Fees" value={form.fees} onChange={(e) => setForm({ ...form, fees: e.target.value })} className={input} />
            <input placeholder="Broker / exchange" value={form.venue} onChange={(e) => setForm({ ...form, venue: e.target.value })} className={input} />
            <input placeholder="Order # or tx hash" value={form.reference} onChange={(e) => setForm({ ...form, reference: e.target.value })} className={input} />
            <input placeholder="Evidence link (https://…)" value={form.evidenceUrl} onChange={(e) => setForm({ ...form, evidenceUrl: e.target.value })} className={`${input} col-span-2 sm:col-span-3`} />
            <input placeholder="Note" value={form.note} onChange={(e) => setForm({ ...form, note: e.target.value })} className={`${input} col-span-2 sm:col-span-3`} />
          </div>
          <button disabled={!!busy} className="mt-3 rounded-md bg-[#3ca5de] px-4 py-1.5 text-sm font-semibold disabled:opacity-50">Save trade</button>
        </form>

        <div className="rounded-xl border border-white/10 bg-white/[0.03] p-4">
          <h2 className="font-bold">Import and sync</h2>
          <p className="mt-1 text-xs text-gray-400">CSV columns (header row, any order): date, symbol, side, quantity, price, currency, fees, venue, reference, evidence_url, note. Re-importing the same file never duplicates trades.</p>
          <label className="mt-3 inline-block cursor-pointer rounded-md border border-white/20 px-3 py-1.5 text-sm">
            Import CSV
            <input
              type="file"
              accept=".csv,text/csv"
              className="hidden"
              onChange={(event) => {
                const file = event.target.files?.[0];
                event.target.value = "";
                if (file) run("Importing", async () => { const r = await api("/api/platform/admin/reserve/trades", { method: "POST", body: JSON.stringify({ csv: await file.text() }) }); await refresh(); return `Imported ${r.imported} trades.`; });
              }}
            />
          </label>
          <button onClick={() => run("Syncing Hyperliquid", async () => { const r = await api("/api/platform/admin/reserve/trades", { method: "POST", body: JSON.stringify({ sync: "hyperliquid" }) }); await refresh(); return `Stored ${r.synced} Hyperliquid fills.`; })} disabled={!!busy} className="ml-2 rounded-md border border-white/20 px-3 py-1.5 text-sm disabled:opacity-50">Sync Hyperliquid fills</button>
          <button onClick={() => download(`/api/platform/admin/reserve/trades?format=csv`, "reserve-trades.csv")} className="ml-2 rounded-md border border-white/20 px-3 py-1.5 text-sm">Download all trades</button>
          {saved.length > 0 && (
            <div className="mt-4">
              <h3 className="text-sm font-semibold">Saved audits</h3>
              <ul className="mt-1 space-y-1 text-xs text-gray-300">
                {saved.map((audit) => (
                  <li key={audit.id} className="flex flex-wrap justify-between gap-2">
                    <span>As of {audit.asOf} · saved {new Date(audit.generatedAt).toLocaleString()}</span>
                    <span>{usd(audit.valueUsd)} · {audit.ready ? "ready" : `${audit.open} open`} · <button className="text-[#3ca5de]" onClick={() => download(`/api/platform/admin/reserve/audit?id=${encodeURIComponent(audit.id)}&format=csv`, `reserve-audit-${audit.id}.csv`)}>CSV</button></span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      </section>

      <section className="mt-8">
        <h2 className="font-bold">Trades to {asOf} ({trades.length})</h2>
        <div className="mt-2 max-h-[480px] overflow-auto rounded-xl border border-white/10">
          <table className="w-full min-w-[760px] text-left text-xs">
            <thead className="sticky top-0 bg-[#141821] text-gray-400">
              <tr>{["Date", "Symbol", "Side", "Quantity", "Price", "Venue", "Reference / evidence", ""].map((h) => <th key={h} className="px-3 py-2 font-semibold">{h}</th>)}</tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {trades.slice().reverse().map((trade) => (
                <tr key={trade.id}>
                  <td className="px-3 py-1.5 tabular-nums">{trade.date}</td>
                  <td className="px-3 py-1.5 font-semibold">{trade.symbol}</td>
                  <td className="px-3 py-1.5">{trade.side}</td>
                  <td className="px-3 py-1.5 tabular-nums">{qty(trade.quantity)}</td>
                  <td className="px-3 py-1.5 tabular-nums">{trade.price ? `${trade.price} ${trade.currency}` : "—"}</td>
                  <td className="px-3 py-1.5">{trade.venue}</td>
                  <td className="max-w-[220px] truncate px-3 py-1.5">
                    {trade.evidenceUrl ? <a href={trade.evidenceUrl} target="_blank" rel="noopener noreferrer" className="text-[#3ca5de]">{trade.reference || "evidence"} ↗</a> : trade.reference || <span className="text-amber-300">missing</span>}
                  </td>
                  <td className="px-3 py-1.5 text-right">
                    {trade.source !== "hyperliquid" && (
                      <button className="text-gray-500 hover:text-red-300" onClick={() => confirm(`Remove ${trade.side} ${trade.quantity} ${trade.symbol} on ${trade.date}?`) && run("Removing", async () => { await api("/api/platform/admin/reserve/trades", { method: "DELETE", body: JSON.stringify({ id: trade.id }) }); await refresh(); return "Trade removed."; })}>Remove</button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </main>
    </div>
  );
}
