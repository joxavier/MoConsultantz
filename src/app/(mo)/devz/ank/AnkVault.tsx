"use client";
import React, { useCallback, useEffect, useState } from "react";
import type { SquadsVault } from "@/lib/ank/squads";

// View-only Squads-style vault: a multisig where every payment needs a set
// number of member approvals. Read live from Solana via /api/ank/vault.
// Used on Ank and on MoVestmentz.
const short = (address: string) => `${address.slice(0, 4)}…${address.slice(-4)}`;
const usd = (value: number | null | undefined) =>
  value == null ? "—" : new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: value < 100 ? 2 : 0 }).format(value);
const amount = (value: number) => value.toLocaleString("en-US", { maximumFractionDigits: value < 1 ? 6 : 2 });
const solscan = (address: string) => `https://solscan.io/account/${address}`;

const STATUS_COLOR: Record<string, string> = {
  Active: "bg-amber-400/15 text-amber-300",
  Approved: "bg-sky-400/15 text-sky-300",
  Executed: "bg-emerald-400/15 text-emerald-300",
  Rejected: "bg-red-400/15 text-red-300",
  Cancelled: "bg-white/10 text-gray-300",
};

export default function AnkVault({ initialAddress = "" }: { initialAddress?: string }) {
  const [input, setInput] = useState(initialAddress);
  const [vault, setVault] = useState<SquadsVault | null>(null);
  const [state, setState] = useState<"idle" | "loading" | "empty" | "error">("loading");
  const [error, setError] = useState("");

  const load = useCallback(async (address: string) => {
    setState("loading");
    setError("");
    try {
      const response = await fetch(`/api/ank/vault${address ? `?address=${encodeURIComponent(address)}` : ""}`);
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.error || "Couldn't read that vault.");
      if (!payload.configured) {
        setVault(null);
        setState("empty");
        return;
      }
      setVault(payload.vault);
      setInput(payload.vault.multisig);
      setState("idle");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Couldn't read that vault.");
      setState("error");
    }
  }, []);

  useEffect(() => {
    const fromUrl = new URLSearchParams(window.location.search).get("vault") || initialAddress;
    load(fromUrl);
  }, [initialAddress, load]);

  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    const address = input.trim();
    if (!address) return;
    const url = new URL(window.location.href);
    url.searchParams.set("vault", address);
    window.history.replaceState(null, "", url.toString());
    load(address);
  };

  return (
    <div className="rounded-xl border border-white/10 bg-white/[0.04] p-4 text-left text-white sm:p-5">
      <form onSubmit={submit} className="flex flex-col gap-2 sm:flex-row">
        <label htmlFor="ank-vault-address" className="sr-only">Squads multisig address</label>
        <input
          id="ank-vault-address"
          value={input}
          onChange={(event) => setInput(event.target.value)}
          placeholder="Squads multisig address"
          spellCheck={false}
          className="min-w-0 flex-1 rounded-lg border border-white/15 bg-black/40 px-3 py-2 font-mono text-xs text-gray-100 placeholder:text-gray-500 focus:border-emerald-400 focus:outline-none sm:text-sm"
        />
        <button type="submit" className="rounded-lg bg-emerald-400 px-4 py-2 text-sm font-semibold text-black hover:bg-emerald-300 disabled:opacity-60" disabled={state === "loading"}>
          {state === "loading" ? "Reading…" : "View vault"}
        </button>
      </form>

      {state === "empty" && <p className="mt-3 text-sm text-gray-400">Paste a Squads v4 multisig address to see its members, approval rule, balances and latest proposals, read live from Solana.</p>}
      {state === "error" && <p className="mt-3 text-sm text-red-300">{error}</p>}
      {state === "loading" && !vault && <div className="mt-4 h-32 animate-pulse rounded-lg bg-white/5" />}

      {vault && (
        <div className={`mt-4 space-y-4 transition-opacity ${state === "loading" ? "opacity-60" : ""}`}>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            {[
              { label: "Vault balance", value: usd(vault.totalUsd) },
              { label: "Approvals needed", value: `${vault.threshold} of ${vault.members.filter((member) => member.vote).length}` },
              { label: "Time lock", value: vault.timeLockSeconds ? `${Math.round(vault.timeLockSeconds / 3600) || "<1"}h` : "None" },
              { label: "Transactions", value: vault.transactionIndex.toLocaleString() },
            ].map((stat) => (
              <div key={stat.label} className="rounded-lg bg-black/30 px-3 py-2">
                <p className="text-[11px] text-gray-400">{stat.label}</p>
                <p className="text-lg font-bold tabular-nums">{stat.value}</p>
              </div>
            ))}
          </div>

          <div className="grid gap-4 lg:grid-cols-3">
            <div>
              <h3 className="text-xs font-semibold uppercase tracking-[0.2em] text-emerald-300">Holdings</h3>
              <ul className="mt-2 space-y-1 text-sm">
                <li className="flex justify-between gap-2"><span>{amount(vault.sol)} SOL</span><span className="tabular-nums text-gray-400">{usd(vault.solUsd)}</span></li>
                {vault.tokens.slice(0, 6).map((token) => (
                  <li key={token.mint} className="flex justify-between gap-2">
                    <span className="truncate">{amount(token.amount)} {token.symbol || short(token.mint)}</span>
                    <span className="tabular-nums text-gray-400">{usd(token.valueUsd)}</span>
                  </li>
                ))}
                {vault.tokens.length > 6 && <li className="text-xs text-gray-500">+{vault.tokens.length - 6} more tokens</li>}
              </ul>
            </div>
            <div>
              <h3 className="text-xs font-semibold uppercase tracking-[0.2em] text-emerald-300">Members</h3>
              <ul className="mt-2 space-y-1 text-sm">
                {vault.members.map((member) => (
                  <li key={member.key} className="flex items-center justify-between gap-2">
                    <a href={solscan(member.key)} target="_blank" rel="noopener noreferrer" className="font-mono text-xs text-gray-200 hover:text-emerald-300">{short(member.key)}</a>
                    <span className="text-[11px] text-gray-400">{[member.initiate && "propose", member.vote && "vote", member.execute && "execute"].filter(Boolean).join(" · ")}</span>
                  </li>
                ))}
              </ul>
            </div>
            <div>
              <h3 className="text-xs font-semibold uppercase tracking-[0.2em] text-emerald-300">Latest proposals</h3>
              {vault.proposals.length === 0 ? (
                <p className="mt-2 text-sm text-gray-400">No proposals yet.</p>
              ) : (
                <ul className="mt-2 space-y-1 text-sm">
                  {vault.proposals.map((proposal) => (
                    <li key={proposal.address} className="flex items-center justify-between gap-2">
                      <a href={solscan(proposal.address)} target="_blank" rel="noopener noreferrer" className="hover:text-emerald-300">#{proposal.index}</a>
                      <span className="text-[11px] text-gray-400">{proposal.approved}/{vault.threshold} approved</span>
                      <span className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${STATUS_COLOR[proposal.status] || "bg-white/10 text-gray-300"}`}>{proposal.status}</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>

          <p className="text-[11px] text-gray-500 [overflow-wrap:anywhere]">
            View only, read from Solana {new Date(vault.readAt).toLocaleTimeString()}. Vault{" "}
            <a href={solscan(vault.vault)} target="_blank" rel="noopener noreferrer" className="font-mono text-gray-400 hover:text-emerald-300">{vault.vault}</a>
          </p>
        </div>
      )}
    </div>
  );
}
