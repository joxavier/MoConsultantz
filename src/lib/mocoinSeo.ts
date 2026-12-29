import treasuryConfig from "@/data/treasuryConfig.json";

// FAQs and structured data for the MoVestmentz page (MoCoin and its
// Strategic Reserve; breadcrumbs come from src/lib/siteMap.ts). The same FAQ
// text is shown on the page and sent as FAQPage JSON-LD, so search engines
// and AI assistants read what visitors see.

export const SITE_URL = "https://modevz.ca";
export const MOCOIN_MINT = treasuryConfig.mocoin.mintAddress;
export const MOCOIN_POOL = treasuryConfig.mocoin.poolAddress;
export const RAYDIUM_SWAP_URL = `https://raydium.io/swap/?inputMint=sol&outputMint=${MOCOIN_MINT}`;

export type Faq = { question: string; answer: string };

export const MOCOIN_FAQS: Faq[] = [
  {
    question: "What is MoCoin?",
    answer:
      "MoCoin is MoDevz's token on the Solana blockchain. MoDevz plans and services are priced in it at its live price, and it unlocks MoPass membership tiers, and is backed by the MoCoin Strategic Reserve.",
  },
  {
    question: "What is the MoCoin contract address?",
    answer: `MoCoin's Solana token mint address is ${MOCOIN_MINT}. Its main liquidity pool is ${MOCOIN_POOL} on Raydium.`,
  },
  {
    question: "How do I buy MoCoin?",
    answer:
      "Swap SOL for MoCoin on Raydium (raydium.io) using the mint address above, from a Solana wallet such as Phantom or Solflare. Always check the mint address before swapping.",
  },
  {
    question: "What backs MoCoin?",
    answer:
      "The MoCoin Strategic Reserve: a treasury of stocks, crypto, cash and private investments. Its holdings, live value and how much of MoCoin's market cap it covers are published live at modevz.ca/vestmentz/mocoin#reserve.",
  },
  {
    question: "What are the MoPass tiers?",
    answer:
      "Holding MoCoin unlocks MoPass tiers: Pioneer (10,000 MoCoin) for governance voting and community access, Builder (50,000 MoCoin) for launchpad allocations and priority support, and Executive (250,000 MoCoin) for the highest allocation multiplier and revenue share from the Strategic Reserve.",
  },
  {
    question: "What is MoPass and how much does it cost?",
    answer:
      "MoPass is a recurring MoCoin buy paid by card. Pick a tier (Pioneer, Builder or Executive), an amount of at least US$300 and how often: weekly, monthly, quarterly, yearly or a custom period. Each purchase adds a US$20 service fee, and you can cancel any time.",
  },
  {
    question: "Can I pay for MoDevz services with MoCoin?",
    answer:
      "Not at checkout yet. MoDevz plans and sessions show their price in MoCoin at its live price, next to a fixed US dollar price, and the US dollar price is what you pay at checkout.",
  },
];

export const RESERVE_FAQS: Faq[] = [
  {
    question: "What is the MoCoin Strategic Reserve?",
    answer:
      "The Strategic Reserve is the treasury that backs MoCoin. This page tracks every holding at live prices and compares the reserve's total value with MoCoin's market cap.",
  },
  {
    question: "What assets does the Strategic Reserve hold?",
    answer:
      "Stocks, crypto, US and Canadian dollar cash and a private pre-seed portfolio, plus MoCoin and MoCoin liquidity pool positions on Solana. The Holdings tab lists every position at live prices; target allocations and the watchlist are open to MoCoin holders.",
  },
  {
    question: "How is MoCoin's market cap calculated?",
    answer:
      "MoCoin's price comes live from its MoCoin/SOL liquidity pool on Raydium, read straight from Solana. Market cap is that price times the circulating supply, which, as on CoinMarketCap, leaves out the MoCoin held by the treasury.",
  },
  {
    question: "What does Reserve Backing mean?",
    answer:
      "Reserve Backing is the reserve's total value as a percentage of MoCoin's market cap. At 100% the reserve is worth as much as every circulating MoCoin combined.",
  },
  {
    question: "How often are prices updated?",
    answer:
      "MoCoin's price is read from its Solana pool about every 15 seconds while the page is open. Stocks and crypto (from Yahoo Finance) and the USD/CAD rate refresh every five minutes. Values can be shown in Canadian dollars, US dollars or bitcoin.",
  },
  {
    question: "Is this investment advice?",
    answer:
      "No. The Strategic Reserve page is a transparency report. Projections compound the last month's return and are illustrations, not forecasts.",
  },
];

export function faqJsonLd(faqs: Faq[]) {
  return {
    "@type": "FAQPage",
    mainEntity: faqs.map((faq) => ({
      "@type": "Question",
      name: faq.question,
      acceptedAnswer: { "@type": "Answer", text: faq.answer },
    })),
  };
}

// Escapes "<" so text can't close the <script> tag it is embedded in.
export const jsonLdScript = (data: object) => JSON.stringify({ "@context": "https://schema.org", ...data }).replace(/</g, "\\u003c");
