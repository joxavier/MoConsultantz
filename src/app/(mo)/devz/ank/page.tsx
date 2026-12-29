"use client"
import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { ArrowRight, ArrowDownLeft, ArrowUpRight, BarChart3, Check, CreditCard, FileText, Fingerprint, Lock, Receipt, Send, ShieldCheck, Smartphone, Users, Wallet } from 'lucide-react';
import AnkLogo from './AnkLogo';
import AnkVault from './AnkVault';
import QuantumCheck from './QuantumCheck';

// Pages on ank.modevz.ca are rewritten under /devz/ank by the middleware, so
// "/signin" here resolves to /devz/ank/signin on the subdomain.
// Early access: the sign-in page adds emails without an account to the
// launch list.
const WAITLIST_HREF = "/signin";
// The account page sends anyone signed out to the sign-in page.
const IDENTITY_HREF = "/account";

const SectionHeading = ({ eyebrow, title }: { eyebrow: string; title: string }) => (
  <div className="mb-5">
    <div className="text-emerald-300 text-xs font-semibold tracking-[0.25em] uppercase mb-1">{eyebrow}</div>
    <h2 className="text-2xl md:text-3xl font-black tracking-tight text-white">{title}</h2>
  </div>
);

// Illustrative preview of the planned business account. All figures are sample data.
const AppPreview = () => {
  const activity = [
    { icon: <ArrowDownLeft className="w-4 h-4" />, label: "Invoice #1042 paid", amount: "+$2,450.00", positive: true },
    { icon: <ArrowUpRight className="w-4 h-4" />, label: "Supplier payment", amount: "-$812.37", positive: false },
    { icon: <CreditCard className="w-4 h-4" />, label: "Card · Office supplies", amount: "-$64.18", positive: false },
  ];
  return (
    <div className="relative w-full max-w-md mx-auto">
      <div className="absolute -inset-6 bg-emerald-500/20 blur-3xl rounded-full"></div>
      <div className="relative bg-slate-900/90 backdrop-blur-xl border border-white/10 rounded-3xl p-6 shadow-2xl">
        <div className="flex items-center justify-between mb-6">
          <span className="text-sm text-gray-400">Operating account · CAD</span>
          <span className="text-[10px] uppercase tracking-widest text-emerald-300 bg-emerald-400/10 px-2 py-1 rounded-full">Sample</span>
        </div>
        <div className="text-4xl font-black text-white tracking-tight mb-1">$48,320.55</div>
        <div className="text-sm text-gray-400 mb-6">Available balance</div>
        <div className="grid grid-cols-3 gap-3 mb-6">
          {[{ icon: <Send className="w-4 h-4" />, label: "Pay" }, { icon: <FileText className="w-4 h-4" />, label: "Invoice" }, { icon: <CreditCard className="w-4 h-4" />, label: "Cards" }].map((action) => (
            <div key={action.label} className="flex flex-col items-center gap-2 bg-white/5 rounded-xl py-3 text-gray-200 text-xs">
              <span className="text-emerald-300">{action.icon}</span>
              {action.label}
            </div>
          ))}
        </div>
        <div className="space-y-3">
          {activity.map((item) => (
            <div key={item.label} className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="w-8 h-8 rounded-full bg-white/5 flex items-center justify-center text-gray-300">{item.icon}</div>
                <span className="text-sm text-gray-200">{item.label}</span>
              </div>
              <span className={`text-sm font-semibold ${item.positive ? 'text-emerald-300' : 'text-gray-300'}`}>{item.amount}</span>
            </div>
          ))}
        </div>
        <div className="mt-6 flex items-center justify-between bg-emerald-400/10 border border-emerald-400/20 rounded-xl px-4 py-3">
          <span className="text-xs text-emerald-200">GST/HST set aside this quarter</span>
          <span className="text-sm font-semibold text-emerald-200">$3,140.00</span>
        </div>
      </div>
    </div>
  );
};

export default function AnkPage() {
  const [isVisible, setIsVisible] = useState(false);

  useEffect(() => {
    setIsVisible(true);
  }, []);

  const identity = [
    { icon: <Fingerprint className="w-5 h-5" />, title: "One sign-in", description: "Sign in once with a wallet and you're signed in on every Mo site." },
    { icon: <Wallet className="w-5 h-5" />, title: "Four chains, one identity", description: "Link Solana, Sui, XRP Ledger and Bitcoin wallets. You prove each one with a signature, never a transaction." },
    { icon: <ShieldCheck className="w-5 h-5" />, title: "Quantum check by Domin8", description: "See which linked wallets already show their public key, and what to do about it." },
  ];

  const features = [
    { icon: <Send className="w-5 h-5" />, title: "Fast Payments", description: "Pay suppliers and contractors and get paid by customers, all from one account." },
    { icon: <CreditCard className="w-5 h-5" />, title: "Team Cards", description: "Issue physical and virtual cards with per-person limits and real-time controls." },
    { icon: <FileText className="w-5 h-5" />, title: "Invoicing", description: "Send professional invoices and see the moment they're paid." },
    { icon: <Receipt className="w-5 h-5" />, title: "Expense Capture", description: "Snap receipts and match them to transactions automatically." },
    { icon: <BarChart3 className="w-5 h-5" />, title: "Cash Flow Insights", description: "See where money is going and what's coming in before it lands." },
    { icon: <Users className="w-5 h-5" />, title: "Accountant Access", description: "Give your bookkeeper read-only access and sync to your accounting software." },
  ];

  const canada = [
    "Set aside GST/HST automatically as revenue comes in",
    "Remittance reminders so tax deadlines don't sneak up",
    "Hold and pay in Canadian and U.S. dollars",
    "Built for sole proprietors, partnerships, and incorporated businesses",
  ];

  const steps = [
    { title: "Apply online", description: "Tell us about your business. No branch visit required." },
    { title: "Verify your identity", description: "Confirm who you are and who owns the business, right from your phone." },
    { title: "Start running your business", description: "Fund your account, order cards, and send your first invoice." },
  ];

  const security = [
    { icon: <Lock className="w-5 h-5" />, title: "Encryption", description: "Data is encrypted in transit and at rest." },
    { icon: <ShieldCheck className="w-5 h-5" />, title: "Two-factor sign-in", description: "Every sign-in is protected with a second factor." },
    { icon: <Smartphone className="w-5 h-5" />, title: "Instant card controls", description: "Freeze a card or change limits in seconds." },
  ];

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-950 via-black to-slate-900">
      {/* Top bar */}
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 pt-24 flex items-center justify-between">
        <AnkLogo />
        <div className="flex items-center gap-3">
          <Link href="/signin" className="text-sm font-semibold text-gray-200 hover:text-white px-4 py-2">Sign in</Link>
          <a href={WAITLIST_HREF} className="text-sm font-semibold bg-emerald-400 text-black px-4 py-2 rounded-lg hover:bg-emerald-300 transition-colors">Get early access</a>
        </div>
      </div>

      {/* Hero */}
      <section className="relative overflow-hidden">
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top_left,_rgba(52,211,153,0.15),_transparent_55%)]"></div>
        <div className="relative max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 pt-8 pb-12 grid lg:grid-cols-2 gap-10 items-center">
          <div className={`transition-all duration-700 ${isVisible ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-6'}`}>
            <div className="inline-flex items-center gap-2 text-xs font-semibold text-emerald-200 bg-emerald-400/10 border border-emerald-400/20 rounded-full px-3 py-1 mb-4">
              <span className="w-2 h-2 rounded-full bg-emerald-400"></span>
              Built in Canada for small business owners
            </div>
            <h1 className="text-4xl md:text-5xl font-black tracking-tight text-white mb-4 leading-[1.05]">
              One business identity,
              <span className="block bg-gradient-to-r from-emerald-200 via-emerald-400 to-teal-500 bg-clip-text text-transparent">
                on every chain you use.
              </span>
            </h1>
            <p className="text-lg text-gray-300 mb-6 leading-relaxed max-w-xl">
              Ank brings your business&apos;s Solana, Sui, XRP Ledger and Bitcoin wallets into one
              sign-in, and shows you which wallets to move first in a quantum world.
            </p>
            <div className="flex flex-col sm:flex-row gap-3">
              <a href={IDENTITY_HREF} className="inline-flex items-center justify-center bg-emerald-400 text-black px-6 py-3 rounded-lg font-semibold hover:bg-emerald-300 transition-colors shadow-lg shadow-emerald-500/20">
                Manage your identity
                <ArrowRight className="w-5 h-5 ml-2" />
              </a>
              <a href="#business-account" className="inline-flex items-center justify-center border-2 border-white/30 text-white px-6 py-3 rounded-lg font-semibold hover:bg-white hover:text-black transition-colors">
                Business accounts
              </a>
            </div>
          </div>
          <QuantumCheck />
        </div>
      </section>

      {/* Identity: live today */}
      <section id="identity" className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-10 scroll-mt-24">
        <SectionHeading eyebrow="Available now" title="Your digital identity, managed in one place." />
        <div className="grid gap-3 lg:grid-cols-3">
          {identity.map((item) => (
            <div key={item.title} className="flex items-start gap-3 bg-white/5 rounded-xl p-4 border border-white/10">
              <div className="text-emerald-300 mt-0.5 shrink-0">{item.icon}</div>
              <div>
                <h3 className="font-bold text-white">{item.title}</h3>
                <p className="text-sm text-gray-300 leading-relaxed">{item.description}</p>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Business account: planned */}
      <section id="business-account" className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-10 scroll-mt-24">
        <SectionHeading eyebrow="Coming next · early access" title="A business account built on that identity." />
        <div className="grid items-center gap-8 lg:grid-cols-[1fr_24rem]">
        <div className="grid sm:grid-cols-2 gap-3">
          {features.map((feature) => (
            <div key={feature.title} className="flex items-start gap-3 bg-white/5 rounded-xl p-4 border border-white/10 hover:border-emerald-400/50 transition-colors">
              <div className="text-emerald-300 mt-0.5 shrink-0">{feature.icon}</div>
              <div>
                <h3 className="font-bold text-white">{feature.title}</h3>
                <p className="text-sm text-gray-300 leading-relaxed">{feature.description}</p>
              </div>
            </div>
          ))}
        </div>
        <AppPreview />
        </div>
      </section>

      {/* Team vault: Squads-style multisig, view only for now */}
      <section id="vault" className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-6 scroll-mt-24">
        <SectionHeading eyebrow="On-chain team vault" title="Every payment, approved by your team." />
        <p className="-mt-3 mb-4 max-w-3xl text-sm text-gray-300 leading-relaxed">
          Ank vaults are Squads-style multisig accounts on Solana: funds move only when enough members approve. See any
          vault&apos;s members, approval rule, balances and latest proposals, live from the chain.
        </p>
        <AnkVault />
      </section>

      {/* Made for Canada, how to open, and security, side by side */}
      <section className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-6 grid gap-3 lg:grid-cols-3">
        <div className="bg-white/5 rounded-xl p-5 border border-white/10">
          <div className="text-emerald-300 text-xs font-semibold tracking-[0.25em] uppercase mb-2">Made for Canada</div>
          <h2 className="text-xl font-black text-white mb-3">Tax season, without the scramble.</h2>
          <ul className="space-y-2">
            {canada.map((item) => (
              <li key={item} className="flex items-start gap-2 text-sm text-gray-200">
                <Check className="w-4 h-4 text-emerald-300 mt-0.5 shrink-0" />
                <span>{item}</span>
              </li>
            ))}
          </ul>
        </div>
        <div className="bg-white/5 rounded-xl p-5 border border-white/10">
          <div className="text-emerald-300 text-xs font-semibold tracking-[0.25em] uppercase mb-2">Getting started</div>
          <h2 className="text-xl font-black text-white mb-3">Open in minutes</h2>
          <ol className="space-y-3">
            {steps.map((step, index) => (
              <li key={step.title} className="flex items-start gap-3">
                <span className="w-6 h-6 rounded-full bg-emerald-400 text-black text-xs font-bold flex items-center justify-center shrink-0">{index + 1}</span>
                <div>
                  <h3 className="text-sm font-bold text-white">{step.title}</h3>
                  <p className="text-sm text-gray-300 leading-relaxed">{step.description}</p>
                </div>
              </li>
            ))}
          </ol>
        </div>
        <div className="bg-white/5 rounded-xl p-5 border border-white/10">
          <div className="text-emerald-300 text-xs font-semibold tracking-[0.25em] uppercase mb-2">Security</div>
          <h2 className="text-xl font-black text-white mb-3">Built in from day one</h2>
          <ul className="space-y-3">
            {security.map((item) => (
              <li key={item.title} className="flex items-start gap-3">
                <div className="text-emerald-300 mt-0.5 shrink-0">{item.icon}</div>
                <div>
                  <h3 className="text-sm font-bold text-white">{item.title}</h3>
                  <p className="text-sm text-gray-300 leading-relaxed">{item.description}</p>
                </div>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* CTA */}
      <section className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
        <div className="flex flex-col items-center justify-between gap-4 rounded-xl border border-emerald-400/40 bg-gradient-to-r from-emerald-500/20 via-black to-slate-900 p-6 text-center md:flex-row md:text-left">
          <div>
            <h2 className="text-2xl font-black text-white">Be one of the first.</h2>
            <p className="text-sm text-gray-300 mt-1">Ank business accounts are launching soon. Request early access and we&apos;ll reach out when they open in your province.</p>
          </div>
          <a href={WAITLIST_HREF} className="inline-flex shrink-0 items-center justify-center bg-emerald-400 text-black px-6 py-3 rounded-lg font-semibold hover:bg-emerald-300 transition-colors">
            Get early access
            <ArrowRight className="w-5 h-5 ml-2" />
          </a>
        </div>
      </section>

      {/* Disclaimer */}
      <section className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 pt-4 pb-20">
        <p className="text-xs text-gray-500 leading-relaxed text-center">
          Ank&apos;s digital identity and quantum check are available now. The check is guidance: it does not make a wallet
          quantum-safe. Ank business accounts are not yet available and are not accepting deposits. Their features are
          planned and may change before launch. Account availability will depend on regulatory approvals and partner arrangements.
          App screens shown are illustrative and use sample data.
        </p>
      </section>
    </div>
  );
}
