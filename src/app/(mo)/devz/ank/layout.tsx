import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Ank | Multichain Digital Identity for Small Business Owners",
  description: "Manage your business's digital identity across Solana, Sui, the XRP Ledger and Bitcoin with one sign-in, and check which wallets a future quantum computer could put at risk.",
  alternates: { canonical: "https://ank.modevz.ca" },
  openGraph: {
    title: "Ank | Multichain Digital Identity for Small Business Owners",
    description: "One sign-in for your business across four blockchains, with a quantum check on every wallet. Built in Canada for small business owners.",
    url: "https://ank.modevz.ca",
    siteName: "Ank",
  },
};

export default function AnkLayout({ children }: { children: React.ReactNode }) {
  return children;
}
