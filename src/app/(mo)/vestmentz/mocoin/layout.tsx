import type { Metadata } from "next";

// Metadata only: the page is a client component. MoVestmentz is this one
// page: MoCoin and its live Strategic Reserve (formerly /vestmentz and
// /vestmentz/mocoin/strategicReserve, which now redirect here). The page
// renders its FAQ structured data; breadcrumbs come from the shared trail.
export const metadata: Metadata = {
  title: "MoVestmentz: MoCoin and its Live Strategic Reserve",
  description:
    "MoVestmentz: MoCoin, MoDevz's Solana token, with live price and market cap, contract address, how to buy on Raydium, MoPass tiers, and the Strategic Reserve backing it: every stock, crypto and cash holding at live prices.",
  alternates: { canonical: "/vestmentz/mocoin" },
  keywords: ["MoVestmentz", "MoCoin", "MoCoin price", "MoCoin market cap", "Solana token", "MoCoin Strategic Reserve", "crypto treasury", "reserve backing", "MoPass", "MoDevz"],
  openGraph: {
    title: "MoVestmentz: MoCoin and its Live Strategic Reserve",
    description: "Live MoCoin price and market cap, MoPass tiers, and every asset in the Strategic Reserve behind it.",
    url: "https://modevz.ca/vestmentz/mocoin",
    images: [{ url: "/mo-dark.png", alt: "MoVestmentz: MoCoin" }],
  },
};

export default function MoCoinLayout({ children }: { children: React.ReactNode }) {
  return children;
}
