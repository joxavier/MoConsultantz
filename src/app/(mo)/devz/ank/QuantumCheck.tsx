"use client";
import React, { useState } from "react";
import { Eye, EyeOff, ShieldCheck } from "lucide-react";
import { quantumReport, type QuantumReport } from "@/lib/ank/quantum";

const NOT_YET = "No quantum computer can do this today. The check reads the address only, and is guidance rather than a guarantee.";

const short = (address: string) => (address.length > 16 ? `${address.slice(0, 6)}…${address.slice(-4)}` : address);

function Report({ report, address }: { report: QuantumReport; address?: string }) {
  const visible = report.exposure === "visible";
  const Icon = visible ? Eye : EyeOff;
  return (
    <div className={`rounded-2xl border p-4 ${visible ? "border-amber-300/30 bg-amber-300/5" : "border-emerald-400/30 bg-emerald-400/5"}`}>
      <p className={`flex items-center gap-2 text-sm font-semibold ${visible ? "text-amber-200" : "text-emerald-200"}`}>
        <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
        {visible ? "Public key visible" : "Public key hidden until it sends"}
      </p>
      <p className="mt-1 text-xs text-gray-400">
        {report.chainName}
        {address && ` · ${short(address)}`}
      </p>
      <p className="mt-2 text-sm leading-relaxed text-gray-200">{report.why}</p>
      <p className="mt-1 text-sm leading-relaxed text-gray-300">{report.advice}</p>
    </div>
  );
}

// For anyone: paste an address. It never leaves the browser.
export default function QuantumCheck() {
  const [address, setAddress] = useState("");
  const [result, setResult] = useState<{ report: QuantumReport | null } | null>(null);

  return (
    <div className="mx-auto w-full max-w-md rounded-3xl border border-white/10 bg-slate-900/90 p-6 shadow-2xl">
      <p className="flex items-center gap-2 text-xs font-semibold text-emerald-300">
        <ShieldCheck className="h-4 w-4" aria-hidden="true" />
        Quantum check by Domin8
      </p>
      <h2 className="mt-2 text-xl font-black text-white">Is your wallet&apos;s key on show?</h2>
      <form
        className="mt-4"
        onSubmit={(event) => {
          event.preventDefault();
          setResult({ report: quantumReport(address) });
        }}
      >
        <label htmlFor="quantum-address" className="text-sm text-gray-300">
          Public wallet address. Never enter a seed phrase or private key.
        </label>
        <input
          id="quantum-address"
          value={address}
          onChange={(event) => {
            setAddress(event.target.value);
            setResult(null);
          }}
          autoComplete="off"
          autoCapitalize="none"
          spellCheck={false}
          placeholder="Solana, Sui, XRP, Bitcoin or EVM"
          className="mt-2 w-full rounded-lg border border-white/20 bg-black/40 px-4 py-3 text-base text-white placeholder:text-gray-500 focus:border-emerald-400 focus:outline-none"
        />
        <button type="submit" disabled={!address.trim()} className="mt-3 w-full rounded-lg bg-emerald-400 px-6 py-3 font-semibold text-black transition-colors hover:bg-emerald-300 disabled:opacity-50">
          Check this wallet
        </button>
      </form>
      <div aria-live="polite" className="mt-4 empty:hidden">
        {result && (result.report ? <Report report={result.report} /> : <p className="text-sm text-red-300">That doesn&apos;t look like a wallet address on a chain we check.</p>)}
      </div>
      <p className="mt-4 text-xs leading-relaxed text-gray-400">{NOT_YET}</p>
    </div>
  );
}

// On the account page: the same check for each wallet linked to the identity.
export function WalletReports({ addresses }: { addresses: string[] }) {
  const checked = addresses.flatMap((address) => {
    const report = quantumReport(address);
    return report ? [{ address, report }] : [];
  });
  return (
    <section className="mt-8">
      <h2 className="flex items-center gap-2 font-bold text-white">
        <ShieldCheck className="h-4 w-4 text-emerald-300" aria-hidden="true" />
        Quantum check by Domin8
      </h2>
      {checked.length ? (
        <>
          <div className="mt-3 space-y-3">
            {checked.map(({ address, report }) => (
              <Report key={address} address={address} report={report} />
            ))}
          </div>
          <p className="mt-3 text-xs leading-relaxed text-gray-400">{NOT_YET}</p>
        </>
      ) : (
        <p className="mt-2 text-sm text-gray-300">Link a wallet to see whether its public key is already visible.</p>
      )}
    </section>
  );
}
