import type { Metadata } from "next";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { CheckCircle2, Mail, User, Wallet } from "lucide-react";
import { SESSION_COOKIE, readSession } from "@/lib/ankAuth";
import { readSession as readMoSession } from "@/lib/moAuth";
import { WalletSignInButton, type WalletChain } from "../../../components/moId";
import AnkLogo from "../AnkLogo";
import { WalletReports } from "../QuantumCheck";
import SignOutButton from "./SignOutButton";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Your account",
  robots: { index: false, follow: false },
};

const ALL_CHAINS: WalletChain[] = ["solana", "sui", "xrp", "btc"];
// moId's CHAIN_LABELS can't be read here: it's a client module and this page
// renders on the server.
const CHAIN_NAMES: Record<WalletChain, string> = { solana: "Solana", sui: "Sui", xrp: "XRP Ledger", btc: "Bitcoin" };

// Your Mo identity, managed on Ank (src/lib/ankLinks.ts): the email and
// wallets signed in to Mo ID across every Mo site, plus your Ank business
// account if you have one.
export default async function AnkAccountPage() {
  const token = cookies().get(SESSION_COOKIE)?.value;
  const mo = readMoSession(token);
  // Pages on ank.modevz.ca are rewritten under /devz/ank, so "/signin" here
  // is the Ank sign-in page.
  if (!mo) redirect("/signin");
  const account = await readSession(token);
  // Web3 login: the account's saved wallet signs in to Ank through Mo ID.
  const wallet = account?.wallet;
  const sessionWallet = mo.w;
  const linked: { chain: WalletChain; address: string }[] = [
    { chain: "solana" as const, address: mo.w },
    { chain: "sui" as const, address: mo.sui },
    { chain: "xrp" as const, address: mo.xrp },
    { chain: "btc" as const, address: mo.btc },
  ].filter((entry): entry is { chain: WalletChain; address: string } => Boolean(entry.address));
  const email = account?.email ?? mo.e;
  const addresses = Array.from(new Set([...(wallet ? [wallet] : []), ...linked.map(({ address }) => address)]));

  if (!account) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-slate-950 via-black to-slate-900 relative overflow-hidden">
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top,_rgba(52,211,153,0.12),_transparent_60%)]"></div>
        <div className="relative max-w-2xl mx-auto px-4 pt-28 pb-24">
          <div className="flex items-center justify-between mb-10">
            <AnkLogo size="md" />
            <SignOutButton />
          </div>
          <div className="bg-slate-900/80 backdrop-blur-xl border border-white/10 rounded-3xl p-6 sm:p-8 shadow-2xl">
            <p className="text-sm text-emerald-300 font-medium flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4" />
              Signed in to Mo
            </p>
            <h1 className="mt-2 text-3xl font-black tracking-tight text-white">Your Mo identity</h1>
            <p className="mt-2 text-sm text-gray-400">One sign-in for Ank, every Mo site, the MoCoin Strategic Reserve and Blot.</p>
            <dl className="mt-6 space-y-3 text-sm">
              {email && (
                <div className="flex items-center gap-3 text-gray-300">
                  <Mail className="w-4 h-4 text-gray-500" />
                  <dt className="sr-only">Email</dt>
                  <dd className="break-all">{email}</dd>
                </div>
              )}
              {linked.map(({ chain, address }) => (
                <div key={chain} className="flex items-start gap-3 text-gray-300">
                  <Wallet className="w-4 h-4 mt-0.5 text-gray-500" />
                  <dt className="sr-only">{CHAIN_NAMES[chain]} wallet</dt>
                  <dd className="break-all">
                    {address}
                    <span className="block text-xs text-gray-500">{CHAIN_NAMES[chain]}</span>
                  </dd>
                </div>
              ))}
            </dl>
            <div className="mt-6">
              <WalletSignInButton chains={ALL_CHAINS} reloadOnSuccess label="Link another wallet" className="font-semibold text-emerald-300 hover:text-emerald-200" errorClassName="mt-2 text-sm text-red-300" />
            </div>
            <WalletReports addresses={addresses} />
            <div className="mt-8 rounded-2xl border border-emerald-400/20 bg-emerald-400/5 p-5 text-sm text-gray-300 leading-relaxed">
              No Ank business account is linked to this sign-in. Ank is in early access: enter your business email on the{" "}
              <a href="/signin" className="font-semibold text-emerald-300 hover:text-emerald-200">sign-in page</a> and we&apos;ll add you to the launch list.
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-950 via-black to-slate-900 relative overflow-hidden">
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top,_rgba(52,211,153,0.12),_transparent_60%)]"></div>
      <div className="relative max-w-2xl mx-auto px-4 pt-28 pb-24">
        <div className="flex items-center justify-between mb-10">
          <AnkLogo size="md" />
          <SignOutButton />
        </div>

        <div className="bg-slate-900/80 backdrop-blur-xl border border-white/10 rounded-3xl p-6 sm:p-8 shadow-2xl">
          <p className="text-sm text-emerald-300 font-medium flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4" />
            Signed in
          </p>
          <h1 className="mt-2 text-3xl font-black tracking-tight text-white">{account.name}</h1>

          <dl className="mt-6 space-y-3 text-sm">
            <div className="flex items-center gap-3 text-gray-300">
              <User className="w-4 h-4 text-gray-500" />
              <dt className="sr-only">Account</dt>
              <dd>{account.name}</dd>
            </div>
            <div className="flex items-center gap-3 text-gray-300">
              <Mail className="w-4 h-4 text-gray-500" />
              <dt className="sr-only">Email</dt>
              <dd className="break-all">{account.email}</dd>
            </div>
            <div className="flex items-center gap-3 text-gray-300">
              <Wallet className="w-4 h-4 text-gray-500" />
              <dt className="sr-only">Wallet</dt>
              <dd className="break-all">
                {wallet ? (
                  <>
                    {wallet}
                    <span className="block text-xs text-gray-500">Signs you in to Ank, every Mo site and the Strategic Reserve.</span>
                  </>
                ) : sessionWallet ? (
                  <>
                    {sessionWallet}
                    <span className="block text-xs text-gray-500">
                      Connected for this session but not saved to your account; it may already be linked to another account.
                    </span>
                  </>
                ) : (
                  <WalletSignInButton reloadOnSuccess label="Link a Solana wallet" className="font-semibold text-emerald-300 hover:text-emerald-200" />
                )}
              </dd>
            </div>
            {linked.filter(({ chain }) => chain !== "solana").map(({ chain, address }) => (
              <div key={chain} className="flex items-start gap-3 text-gray-300">
                <Wallet className="w-4 h-4 mt-0.5 text-gray-500" />
                <dt className="sr-only">{CHAIN_NAMES[chain]} wallet</dt>
                <dd className="break-all">
                  {address}
                  <span className="block text-xs text-gray-500">{CHAIN_NAMES[chain]}, signed in for this session</span>
                </dd>
              </div>
            ))}
          </dl>
          <div className="mt-5">
            <WalletSignInButton chains={ALL_CHAINS} reloadOnSuccess label="Link another wallet" className="text-sm font-semibold text-emerald-300 hover:text-emerald-200" errorClassName="mt-2 text-sm text-red-300" />
          </div>

          <WalletReports addresses={addresses} />
          <div className="mt-8 rounded-2xl border border-emerald-400/20 bg-emerald-400/5 p-5 text-sm text-gray-300 leading-relaxed">
            Ank is in early access. Payments, cards and invoicing will appear here when accounts open.
          </div>
        </div>
      </div>
    </div>
  );
}
