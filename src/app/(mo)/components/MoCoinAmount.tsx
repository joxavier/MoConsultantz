"use client";
import { formatUsd } from "@/lib/booking";
import { moCoinFor, useMoCoinPrice } from "@/lib/mocoinLive";
import LivePriceNote from "./LivePriceNote";

// A service's price in MoCoin at the live pool price, with the US dollar price
// it's worked out from. Dollars are what's charged, so they show on their own
// until the MoCoin price has loaded, if it can't be, and when the amount is
// more MoCoin than exists.
export default function MoCoinAmount({ usd, size = "row" }: { usd: number; size?: "plan" | "row" | "inline" }) {
  const { price } = useMoCoinPrice();
  const amount = usd > 0 ? moCoinFor(usd, price) : null;

  if (size === "inline") return <>{amount ? `≈ ${amount} MoCoin (${formatUsd(usd)})` : formatUsd(usd)}</>;
  if (size === "plan") {
    return (
      <>
        <p className="mt-5 text-4xl font-bold tabular-nums">
          {amount ? (
            <>
              ≈ {amount} <span className="text-lg text-zinc-400">MoCoin</span>
            </>
          ) : (
            formatUsd(usd)
          )}
        </p>
        <p className="mt-2 font-mono text-sm text-zinc-400">{amount ? `${formatUsd(usd)} at checkout` : "Charged in US dollars"}</p>
      </>
    );
  }
  return (
    <span className="block text-right tabular-nums">
      <span className="block font-semibold">{amount ? `≈ ${amount} MoCoin` : formatUsd(usd)}</span>
      {amount && <span className="block text-sm font-normal opacity-65">{formatUsd(usd)}</span>}
    </span>
  );
}

export function MoCoinRateNote({ className = "" }: { className?: string }) {
  const { price, live } = useMoCoinPrice();
  return <LivePriceNote price={price} live={live} className={className} />;
}
