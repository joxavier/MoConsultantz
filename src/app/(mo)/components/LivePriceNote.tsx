"use client";
import { MOCOIN_POOL } from "@/lib/mocoinSeo";
import type { MoCoinLivePrice } from "@/lib/mocoinLive";

// Says where the MoCoin price on screen comes from, and whether it's live.
export default function LivePriceNote({ price, live, className = "" }: { price: MoCoinLivePrice | null; live: boolean; className?: string }) {
  if (!price) return null;
  const time = new Date(price.updatedAt).toLocaleTimeString([], { hour: "numeric", minute: "2-digit", second: "2-digit" });
  return (
    <p className={`flex flex-wrap items-center gap-x-2 gap-y-1 text-xs sm:text-sm ${className}`}>
      <span className="inline-flex items-center gap-1.5 font-semibold">
        <span aria-hidden="true" className={`h-2 w-2 rounded-full ${live ? "bg-emerald-400 motion-safe:animate-pulse" : "bg-amber-400"}`} />
        {live ? "Live" : "Delayed"}
      </span>
      <span>
        {price.source === "solana" ? "from the " : "from DexScreener for the "}
        <a href={`https://dexscreener.com/solana/${MOCOIN_POOL}`} target="_blank" rel="noopener noreferrer" className="underline underline-offset-2">
          MoCoin/SOL pool
        </a>{" "}
        · {time}
      </span>
    </p>
  );
}
