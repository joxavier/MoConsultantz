import type { Metadata } from "next";
import Link from "next/link";

import { BOOKING_URL as bookingUrl } from "@/lib/consulting";

export const metadata: Metadata = {
  title: "Smart Contract Development",
  description: "Smart contract development, token launch engineering, and Web3 integration for founders building on Solana and EVM chains.",
  alternates: { canonical: "/vestmentz/smart-contracts" },
  openGraph: { title: "Smart Contract Development | MoDevz", description: "Smart contracts, token launches, and Web3 integrations built and reviewed by an experienced blockchain developer.", url: "https://modevz.ca/vestmentz/smart-contracts" },
};

const questions = [
  ["Which chains do you build on?", "Solana and EVM-compatible chains (Ethereum, Base, Polygon, and similar). Tell us your target chain during scoping and we'll confirm fit before you commit."],
  ["Can you review a contract someone else wrote?", "Yes. A security-focused review can run standalone or alongside new development, covering access control, common exploit patterns, and gas efficiency."],
  ["Do you help with tokenomics, not just code?", "Yes. Token supply, vesting, and incentive design are reviewed before implementation so the contract encodes a model that actually works."],
  ["Can you make a DAO quantum-resistant?", "Not fully today: Solana's standard signatures aren't quantum-safe yet. What we can do now is design the treasury so its signers can be replaced, and prepare the move for when the network supports quantum-safe keys. Metaparlour is where we're working through this first."],
  ["Is this the same team as MoDevz consulting?", "Yes. Smart contract work is delivered by MoDevz, the same team behind MoConsultantz technical consulting, so you also get the surrounding product, security, and go-to-market support if you need it."],
];

const capabilities = [
  ["Smart contract development", "Custom contracts for token launches, staking, DeFi mechanics, or on-chain business logic on Solana and EVM chains."],
  ["Token launch engineering", "Translate a tokenomics model into audited, deployable contract logic and a tested launch sequence."],
  ["Security review", "A focused pass for access control gaps, common exploit patterns, and gas inefficiencies before you deploy."],
  ["Web3 integration", "Wallet connections, on-chain data, and contract calls wired into an existing product or new front end."],
];

// Metaparlour case study. Only what can be checked on-chain is called live:
// Metaparlour has no program of its own deployed, its multisig isn't in use yet
// and nothing in it is quantum-resistant today. Move a stage up only when it is.
const caseStudy: { status: string; title: string; points: string[] }[] = [
  {
    status: "Live on Solana",
    title: "The token",
    points: [
      "32 million $MP, issued on Solana's Token-2022 standard",
      "Minting switched off for good, so the supply can't grow",
      "A Raydium pool pairing $MP with MoCoin",
    ],
  },
  {
    status: "Voting built, vault not yet in use",
    title: "The DAO",
    points: [
      "Member voting with set voting windows and turnout rules",
      "A Squads vault design where 2 of 3 people must approve before funds move",
      "Checks that show who can approve, and flag a weak setup",
    ],
  },
  {
    status: "Planned",
    title: "Quantum resistance",
    points: [
      "Keep authority in a vault whose signers can be replaced, so keys can change without moving the DAO",
      "Swap in quantum-safe signers once Solana and Squads support them",
      "Sign vote results with NIST's post-quantum ML-DSA standard",
    ],
  },
];

export default function SmartContractsPage() {
  const schema = { "@context": "https://schema.org", "@graph": [
    { "@type": "Service", name: "Smart Contract Development", serviceType: "Smart Contract Development", provider: { "@id": "https://modevz.ca/#organization" }, url: "https://modevz.ca/vestmentz/smart-contracts", areaServed: ["Canada", "United States"], description: "Smart contract development, token launch engineering, security review, and Web3 integration on Solana and EVM chains." },
    { "@type": "FAQPage", mainEntity: questions.map(([question, answer]) => ({ "@type": "Question", name: question, acceptedAnswer: { "@type": "Answer", text: answer } })) },
  ] };

  return (
    <main className="min-h-screen bg-black px-6 pb-24 pt-36 text-white">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(schema).replace(/</g, "\\u003c") }} />
      <article className="mx-auto max-w-5xl">
        <p className="font-mono text-sm uppercase tracking-[0.22em] text-purple-300">Smart contract development</p>
        <h1 className="mt-5 text-4xl font-bold leading-tight sm:text-6xl">Ship a smart contract that matches your tokenomics, not just your deadline.</h1>
        <p className="mt-7 max-w-3xl font-mono text-lg leading-8 text-zinc-300">Joshua Xavier builds and reviews smart contracts for founders launching tokens, DeFi mechanics, or on-chain product features on Solana and EVM chains.</p>
        <div className="mt-9 flex flex-wrap items-center gap-4">
          <a href={bookingUrl} target="_blank" rel="noopener noreferrer" className="inline-block rounded-full bg-purple-500 px-7 py-4 font-bold hover:bg-purple-400">Discuss your project</a>
          <Link href="/start" className="inline-block rounded-full border border-zinc-700 px-7 py-4 font-bold text-zinc-200 hover:border-zinc-500">Not sure what you need? Take the 2-minute assessment</Link>
        </div>

        <section className="mt-20 grid gap-6 md:grid-cols-2">{capabilities.map(([title, copy]) => <div key={title} className="rounded-2xl border border-zinc-800 bg-zinc-950 p-7"><h2 className="text-2xl font-bold">{title}</h2><p className="mt-4 font-mono leading-7 text-zinc-400">{copy}</p></div>)}</section>

        <section id="metaparlour" className="mt-20 scroll-mt-28">
          <p className="font-mono text-sm uppercase tracking-[0.22em] text-purple-300">Case study: Metaparlour</p>
          <h2 className="mt-4 text-3xl font-bold sm:text-5xl">A DAO designed to outlast today&apos;s keys.</h2>
          <p className="mt-5 max-w-3xl font-mono leading-7 text-zinc-300">Metaparlour is a booking marketplace for independent beauty and wellness providers, with its own Solana token, $MP. MoDevz builds it as part of the Mo ecosystem. Here is how its token, voting and treasury fit together, and how far each part has got.</p>
          <div className="mt-8 grid gap-6 lg:grid-cols-3">
            {caseStudy.map((stage) => (
              <div key={stage.title} className="rounded-2xl border border-zinc-800 bg-zinc-950 p-7">
                <p className="text-sm font-semibold text-purple-300">{stage.status}</p>
                <h3 className="mt-2 text-2xl font-bold">{stage.title}</h3>
                <ul className="mt-4 space-y-3 text-zinc-300">
                  {stage.points.map((point) => (
                    <li key={point} className="flex gap-3 leading-6">
                      <span aria-hidden="true" className="mt-2 h-2 w-2 shrink-0 rounded-full bg-purple-400" />
                      {point}
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
          <p className="mt-6 flex flex-wrap gap-x-6 gap-y-2">
            <a href="https://metaparlour.io" className="py-2 text-purple-300 underline underline-offset-4">Visit Metaparlour</a>
            <a href="https://solscan.io/token/HrS8JpduHyVQHBDscLTn8dmv3mUkdZ3QKYSpExoxMPLR" target="_blank" rel="noopener noreferrer" className="py-2 text-purple-300 underline underline-offset-4">Check $MP on Solscan</a>
          </p>
        </section>

        <section className="mt-20"><h2 className="text-3xl font-bold sm:text-5xl">Common questions</h2><div className="mt-8 space-y-8">{questions.map(([question, answer]) => <div key={question}><h3 className="text-xl font-bold">{question}</h3><p className="mt-3 font-mono leading-7 text-zinc-400">{answer}</p></div>)}</div></section>

        <section className="mt-20 rounded-3xl bg-white p-8 text-black sm:p-12"><h2 className="text-3xl font-bold">Start with the contract logic, not the deploy script.</h2><p className="mt-4 max-w-2xl font-mono leading-7 text-zinc-700">Book a 30-minute strategy call to walk through your tokenomics or product requirements and what a secure, correct implementation would take.</p><a href={bookingUrl} target="_blank" rel="noopener noreferrer" className="mt-7 inline-block rounded-full bg-black px-7 py-4 font-bold text-white">Book a free strategy call</a></section>
      </article>
    </main>
  );
}
