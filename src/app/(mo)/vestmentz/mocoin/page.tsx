"use client";
import React, { useEffect, useState } from "react";
import MoPassCheckout from "./MoPassCheckout";
import { MOCOIN_FAQS, MOCOIN_MINT, MOCOIN_POOL, RAYDIUM_SWAP_URL, RESERVE_FAQS, faqJsonLd, jsonLdScript } from "@/lib/mocoinSeo";
import { useMoCoinPrice, withLivePrice } from "@/lib/mocoinLive";
import LivePriceNote from "../../components/LivePriceNote";
import StrategicReserve from "./StrategicReserve";
import AnkVault from "../../devz/ank/AnkVault";

// MoVestmentz is this one page, kept short: MoCoin with its live numbers,
// the Strategic Reserve behind it, MoPass, and one FAQ for both.

// Live MoCoin market data, from the same endpoint as the Strategic Reserve.
type MoCoinMarket = {
  priceUsd: number | null;
  marketCap: number | null;
  volume24h: number | null;
  liquidity: number | null;
  pairUrl?: string | null;
};

const formatUsd = (value: number | null | undefined, compact = true) => {
  if (value == null || !Number.isFinite(value)) return "—";
  if (!compact && value < 1) return `$${value.toPrecision(4)}`;
  return new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", notation: compact ? "compact" : "standard", maximumFractionDigits: 2 }).format(value);
};

const WHY = [
  { title: "On Solana", text: "Fast, low-cost transfers you hold in your own wallet, tradable 24/7." },
  { title: "Reserve-backed", text: "A Strategic Reserve of stocks, crypto and cash, published live below." },
  { title: "Holder access", text: "Tiers unlock governance votes, launchpad allocations and revenue share." },
];

const TIERS = [
  { name: "Pioneer", need: "10,000 MoCoin", perks: "Governance votes, community access, monthly updates", color: "from-[#3b82f6] to-[#06b6d4]" },
  { name: "Builder", need: "50,000 MoCoin", perks: "Launchpad allocations (e.g. MetaParlour), private channels, priority support", color: "from-[#a855f7] to-[#ec4899]" },
  { name: "Executive", need: "250,000 MoCoin", perks: "Top allocation multiplier, reserve revenue share, direct team access", color: "from-[#eab308] to-[#f97316]" },
];

const FAQS = [...MOCOIN_FAQS, ...RESERVE_FAQS];

export default function MoCoin() {
  const [quote, setQuote] = useState<{ market: MoCoinMarket; change1d?: number } | null>(null);
  const { price: livePrice, live } = useMoCoinPrice();
  const [marketStatus, setMarketStatus] = useState<"loading" | "ready" | "error">("loading");
  const [copied, setCopied] = useState(false);
  const [chartOpen, setChartOpen] = useState(false);

  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      try {
        const response = await fetch("/api/market-data", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ symbols: ["MOCOIN"], baseCurrency: "USD" }),
        });
        if (!response.ok) throw new Error(String(response.status));
        const data = (await response.json()).MOCOIN;
        if (!data?.market) throw new Error("No MoCoin quote");
        if (cancelled) return;
        setQuote(data);
        setMarketStatus("ready");
      } catch {
        if (!cancelled) setMarketStatus((status) => (status === "ready" ? status : "error"));
      }
    };
    load();
    const interval = setInterval(load, 5 * 60 * 1000);
    return () => {
      cancelled = true;
      clearInterval(interval);
    };
  }, []);

  // The pool's live price on top of the slower figures; on its own if those fail.
  const current = quote && withLivePrice(quote, livePrice);
  const market: Partial<MoCoinMarket> | null = current?.market ?? (livePrice && { priceUsd: livePrice.priceUsd, liquidity: livePrice.liquidityUsd });
  const change1d = current?.change1d ?? null;
  const tile = (value: string) => (marketStatus === "loading" && value === "—" ? "…" : value);
  const stats = [
    { label: "Price", value: tile(formatUsd(market?.priceUsd, false)), change: change1d },
    { label: "Market cap", value: tile(formatUsd(market?.marketCap)) },
    { label: "Liquidity", value: tile(formatUsd(market?.liquidity)) },
    { label: "24h volume", value: tile(formatUsd(market?.volume24h)) },
  ];

  const copyMint = async () => {
    try {
      await navigator.clipboard.writeText(MOCOIN_MINT);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      // Clipboard blocked: the address is on screen to select by hand.
    }
  };

  return (
    <div className="min-h-screen bg-black text-white" style={{ fontFamily: "'Space Mono', monospace" }}>
      <style dangerouslySetInnerHTML={{ __html: "@import url('https://fonts.googleapis.com/css2?family=Space+Mono:wght@400;700&display=swap');" }} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdScript({ "@graph": [faqJsonLd(FAQS)] }) }} />

      {/* MoCoin: what it is, live numbers, how to buy. */}
      <section id="mocoin" className="relative scroll-mt-24 overflow-hidden px-4 pb-12 pt-28 sm:px-6 sm:pt-32">
        <div aria-hidden="true" className="absolute inset-0 bg-[radial-gradient(ellipse_at_top,rgba(88,28,135,0.35),transparent_60%)]" />
        <div className="relative mx-auto max-w-5xl text-center">
          <p className="text-xs font-semibold uppercase tracking-[0.3em] text-gray-400">MoVestmentz</p>
          <div className="mt-5 flex items-center justify-center gap-4">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/mo-dark.png" alt="" className="h-14 w-14 sm:h-16 sm:w-16" />
            <h1 className="bg-gradient-to-r from-[#3ca5de] via-[#8743f7] to-[#3ca5de] bg-clip-text text-4xl font-bold text-transparent sm:text-6xl">MoCoin</h1>
          </div>
          <p className="mx-auto mt-4 max-w-2xl text-base leading-relaxed text-gray-300 sm:text-lg">
            Mo&apos;s Solana token, backed by a live <a href="#reserve" className="text-[#3ca5de] underline underline-offset-2 hover:text-[#8743f7]">Strategic Reserve</a>.
          </p>

          <div className="mt-6 flex flex-col justify-center gap-3 sm:flex-row">
            <a href={RAYDIUM_SWAP_URL} target="_blank" rel="noopener noreferrer" className="rounded-full bg-gradient-to-r from-[#3ca5de] to-[#8743f7] px-7 py-3 font-bold transition-opacity hover:opacity-90">
              Buy on Raydium ↗
            </a>
            <a href="#MoPass" className="rounded-full border-2 border-[#3ca5de] px-7 py-3 font-bold transition-colors hover:bg-[#3ca5de]/20">
              Recurring buys with MoPass
            </a>
          </div>

          <div className="mt-8 grid grid-cols-2 gap-3 text-left sm:grid-cols-4">
            {stats.map((stat) => (
              <div key={stat.label} className="rounded-xl border border-white/10 bg-white/[0.04] px-4 py-3">
                <p className="text-xs text-gray-400">{stat.label}</p>
                <p className="mt-1 text-xl font-bold tabular-nums sm:text-2xl">{stat.value}</p>
                {stat.change != null && (
                  <p className={`text-xs font-semibold ${stat.change >= 0 ? "text-[#16c784]" : "text-[#ea3943]"}`}>
                    {stat.change >= 0 ? "▲" : "▼"} {Math.abs(stat.change).toFixed(2)}% 24h
                  </p>
                )}
              </div>
            ))}
          </div>
          <LivePriceNote price={livePrice} live={live} className="mt-3 justify-center text-gray-400" />
          {marketStatus === "error" && !livePrice && <p className="mt-3 text-sm text-gray-400">Live market data is unavailable right now.</p>}

          <div className="mt-4 flex flex-wrap items-center justify-center gap-x-3 gap-y-2 text-xs text-gray-400 sm:text-sm">
            <span>Contract</span>
            <button type="button" onClick={copyMint} className="rounded-md border border-white/10 bg-white/[0.04] px-2 py-1 font-mono text-gray-200 [overflow-wrap:anywhere] hover:border-[#3ca5de]" title="Copy the contract address">
              {MOCOIN_MINT} <span className="text-[#3ca5de]">{copied ? "✓ Copied" : "Copy"}</span>
            </button>
            <a href={`https://solscan.io/token/${MOCOIN_MINT}`} target="_blank" rel="noopener noreferrer" className="text-[#3ca5de] hover:text-[#8743f7]">Solscan ↗</a>
            <button type="button" onClick={() => setChartOpen((open) => !open)} aria-expanded={chartOpen} className="text-[#3ca5de] hover:text-[#8743f7]">
              {chartOpen ? "Hide chart" : "Price chart"}
            </button>
          </div>
          {/* The chart loads only when asked for. */}
          {chartOpen && (
            <div className="mt-4 overflow-hidden rounded-xl border border-[#3ca5de]/60">
              <iframe title="MoCoin price chart" src={`https://dexscreener.com/solana/${MOCOIN_POOL}?embed=1&theme=dark&trades=0`} className="h-[380px] w-full border-0" allowFullScreen />
            </div>
          )}

          <div className="mt-8 grid gap-3 text-left sm:grid-cols-3">
            {WHY.map((item) => (
              <div key={item.title} className="rounded-xl border border-white/10 bg-gradient-to-br from-white/[0.05] to-transparent px-4 py-3">
                <p className="font-bold text-[#93c5fd]">{item.title}</p>
                <p className="mt-1 text-sm leading-relaxed text-gray-300">{item.text}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* The Strategic Reserve backing MoCoin, live. */}
      <StrategicReserve />

      {/* Ank: the multisig team vault, the same view as on Ank. */}
      <section id="ank" className="scroll-mt-24 px-4 pt-14 sm:px-6">
        <div className="mx-auto max-w-5xl">
          <div className="mb-4 flex flex-wrap items-end justify-between gap-2">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.25em] text-emerald-300">Ank by Mo</p>
              <h2 className="text-2xl font-bold sm:text-3xl">Multisig vault</h2>
              <p className="mt-1 max-w-2xl text-sm text-gray-300">Squads-style vaults on Solana: funds move only with enough member approvals. Staking for MoCoin holders is coming to Ank.</p>
            </div>
            <a href="https://ank.modevz.ca" className="text-sm font-semibold text-emerald-300 hover:text-emerald-200">Ank ↗</a>
          </div>
          <AnkVault />
        </div>
      </section>

      {/* MoPass: the tiers and recurring buys, in one place. */}
      <section id="MoPass" className="scroll-mt-24 px-4 py-14 sm:px-6">
        <div className="mx-auto max-w-5xl rounded-2xl border-2 border-[#3ca5de]/70 bg-gradient-to-br from-[#3ca5de]/15 to-[#8743f7]/15 p-5 sm:p-8">
          <div className="text-center">
            <h2 className="text-2xl font-bold sm:text-3xl">MoPass</h2>
            <p className="mx-auto mt-2 max-w-2xl text-sm leading-relaxed text-gray-300 sm:text-base">
              Build your MoCoin position with recurring buys: pick a tier, an amount (from $300) and how often, plus a $20 service fee each time.
            </p>
          </div>
          <div className="mt-6 grid gap-3 sm:grid-cols-3">
            {TIERS.map((tier) => (
              <div key={tier.name} className="rounded-xl border border-white/10 bg-black/40 px-4 py-3">
                <p className="font-bold">
                  {tier.name} <span className={`bg-gradient-to-r ${tier.color} bg-clip-text text-sm text-transparent`}>· {tier.need}</span>
                </p>
                <p className="mt-1 text-xs leading-relaxed text-gray-300 sm:text-sm">{tier.perks}</p>
              </div>
            ))}
          </div>
                    <div className="mt-6">
            <MoPassCheckout />
          </div>
        </div>
      </section>

      {/* One FAQ for MoCoin and the reserve; also sent as FAQPage structured data above. */}
      <section id="faq" className="scroll-mt-24 px-4 pb-20 sm:px-6" aria-labelledby="mocoin-faq">
        <div className="mx-auto max-w-3xl">
          <h2 id="mocoin-faq" className="text-center text-2xl font-bold sm:text-3xl">Questions</h2>
          <div className="mt-6 divide-y divide-white/10 overflow-hidden rounded-2xl border border-white/10 bg-white/[0.03]">
            {FAQS.map((faq) => (
              <details key={faq.question} className="group px-5 py-4">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-4 [&::-webkit-details-marker]:hidden">
                  <h3 className="text-sm font-bold sm:text-base">{faq.question}</h3>
                  <span aria-hidden="true" className="text-xl text-[#3ca5de] transition-transform group-open:rotate-45">+</span>
                </summary>
                <p className="mt-2 text-sm leading-relaxed text-gray-300 [overflow-wrap:anywhere]">{faq.answer}</p>
              </details>
            ))}
          </div>
          <p className="mt-6 text-center text-xs text-gray-500">Not financial advice. Always do your own research.</p>
        </div>
      </section>
    </div>
  );
}
