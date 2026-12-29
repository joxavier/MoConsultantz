import type { Metadata } from "next";
import Link from "next/link";
import { BOOKING_HOSTS } from "@/lib/booking";
import { consultingPlans } from "@/lib/consultingPlans";
import MoCoinAmount, { CurrencyPicker, MoCoinRateNote } from "../components/MoCoinAmount";
import { CAPABILITIES, PROCESS, SERVICE_FAQS, SPECIALIST_SERVICES } from "@/lib/services";

// Services & plans: everything you can hire Mo for, on one page. Absorbs the
// old /technical-consulting page and the /services/* pages (both redirect
// here or to the ecosystem; see src/middleware.ts).

export const metadata: Metadata = {
  title: "Services & Plans",
  description:
    "Technical consulting for small businesses: roadmaps, automation, custom software, cybersecurity and quantum readiness, smart contracts and digital marketing, as fixed-scope plans or single sessions.",
  alternates: { canonical: "/plans" },
  openGraph: {
    title: "Services & Plans | Mo",
    description: "Turn an urgent technology problem into a prioritized plan and a focused implementation sprint.",
    url: "https://modevz.ca/plans",
  },
};

const sessions = BOOKING_HOSTS.mo.services;

export default function PlansPage() {
  const schema = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "Service",
        "@id": "https://modevz.ca/plans#service",
        name: "Technical Consulting for Small Businesses",
        serviceType: "Technical consulting and digital transformation",
        provider: { "@id": "https://modevz.ca/#organization" },
        url: "https://modevz.ca/plans",
        areaServed: ["Canada", "United States"],
        description: "Technology strategy, automation and custom software, cybersecurity, digital marketing, blockchain and hands-on implementation for small and growing businesses.",
        hasOfferCatalog: {
          "@type": "OfferCatalog",
          name: "Services & plans",
          itemListElement: [
            ...consultingPlans.map((plan) => ({
              "@type": "Offer",
              name: plan.name,
              description: plan.summary,
              url: `https://modevz.ca/plans#${plan.slug}`,
            })),
            ...SPECIALIST_SERVICES.filter((service) => service.from).map((service) => ({
              "@type": "Offer",
              name: service.name,
              description: service.summary,
              url: `https://modevz.ca/plans#${service.slug}`,
            })),
            ...sessions.map((session) => ({
              "@type": "Offer",
              name: `${session.name} (${session.minutes} min)`,
              description: session.description,
              ...(session.mocoin ? {} : { price: 0, priceCurrency: "USD" }),
              url: "https://modevz.ca/book",
            })),
          ],
        },
      },
      {
        "@type": "FAQPage",
        mainEntity: SERVICE_FAQS.map(([question, answer]) => ({ "@type": "Question", name: question, acceptedAnswer: { "@type": "Answer", text: answer } })),
      },
    ],
  };

  return (
    <main className="min-h-screen bg-black px-4 pb-24 pt-32 text-white sm:px-6 sm:pt-36">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(schema).replace(/</g, "\\u003c") }} />

      {/* Hero */}
      <section className="relative mx-auto max-w-6xl">
        <div className="relative">
          <p className="font-mono text-sm uppercase tracking-[0.22em] text-blue-300">Services &amp; plans</p>
          <h1 className="mt-5 max-w-4xl text-4xl font-bold leading-tight sm:text-6xl">Get a clear technology plan, then build only what matters.</h1>
          <p className="mt-6 max-w-3xl font-mono text-lg leading-8 text-zinc-300">
            Mo helps small and growing businesses diagnose technical bottlenecks, choose practical solutions, and deliver focused improvements, without adding a full-time technical executive.
          </p>
          <div className="mt-9 flex flex-col gap-3 sm:flex-row">
            <Link href="/book" className="rounded-full bg-mo-gradient px-7 py-4 text-center font-bold text-white transition-opacity hover:opacity-90">
              Book a free strategy call
            </Link>
            <Link href="/start" className="rounded-full border border-zinc-700 px-7 py-4 text-center font-bold text-zinc-200 hover:border-zinc-500">
              Not sure what you need? Take the 2-minute assessment
            </Link>
          </div>
          <nav aria-label="On this page" className="mt-10 flex flex-wrap gap-2 font-mono text-sm">
            {[
              ["#what-we-do", "What we do"],
              ["#plans", "Plans"],
              ["#specialist", "Cybersecurity, smart contracts & Ank"],
              ["#sessions", "Sessions"],
              ["#how-it-works", "How it works"],
              ["#faq", "FAQ"],
            ].map(([href, label]) => (
              <a key={href} href={href} className="rounded-full border border-zinc-800 px-4 py-2 text-zinc-300 hover:border-zinc-600 hover:text-white">
                {label}
              </a>
            ))}
          </nav>
        </div>
      </section>

      {/* What we do */}
      <section id="what-we-do" className="mx-auto mt-20 max-w-6xl scroll-mt-28">
        <p className="font-mono text-sm uppercase tracking-[0.2em] text-blue-300">What we do</p>
        <h2 className="mt-4 max-w-3xl text-3xl font-bold sm:text-5xl">Start with the business outcome.</h2>
        <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {CAPABILITIES.map(([title, description], index) => (
            <article key={title} className="rounded-2xl border border-zinc-800 bg-zinc-950 p-7">
              <p className="bg-mo-gradient bg-clip-text font-mono text-sm font-semibold text-transparent">0{index + 1}</p>
              <h3 className="mt-4 text-2xl font-bold">{title}</h3>
              <p className="mt-3 font-mono leading-7 text-zinc-400">{description}</p>
            </article>
          ))}
        </div>
      </section>

      {/* Plans */}
      <section id="plans" className="mx-auto mt-24 max-w-6xl scroll-mt-28">
        <p className="font-mono text-sm uppercase tracking-[0.2em] text-blue-300">Fixed-scope plans</p>
        <h2 className="mt-4 max-w-3xl text-3xl font-bold sm:text-5xl">Choose the level of change your business needs now.</h2>
        <CurrencyPicker className="mt-6" />
        <div className="mt-6 grid gap-6 lg:grid-cols-3">
          {consultingPlans.map((plan, index) => (
            <article
              key={plan.slug}
              id={plan.slug}
              className={`flex scroll-mt-28 flex-col rounded-3xl ${index === 1 ? "bg-mo-gradient p-[1.5px]" : "border border-zinc-800 bg-zinc-950 p-7"}`}
            >
              <div className={index === 1 ? "flex h-full flex-col rounded-[calc(1.5rem-1.5px)] bg-zinc-950 p-7" : "flex h-full flex-col"}>
                <p className="font-mono text-sm uppercase tracking-[0.18em] text-blue-300">
                  {plan.eyebrow}
                  {index === 1 && <span className="ml-2 rounded-full bg-purple-500/20 px-2 py-0.5 text-[11px] text-purple-200">Most popular</span>}
                </p>
                <h3 className="mt-3 text-3xl font-bold">{plan.name}</h3>
                <MoCoinAmount mocoin={plan.mocoin} size="plan" />
                <p className="mt-6 flex-1 font-mono leading-7 text-zinc-300">{plan.summary}</p>
                <Link href="/book" className="mt-8 rounded-full bg-white px-6 py-4 text-center font-bold text-black transition hover:bg-blue-200">
                  Start with a free call
                </Link>
              </div>
            </article>
          ))}
        </div>
        <MoCoinRateNote className="mt-6 font-mono text-zinc-400" />
        <p className="mt-2 font-mono text-sm leading-6 text-zinc-400">
          Prices are set in MoCoin and converted at its live price, so the amount in your currency changes with it. Checkout charges that amount at the time you pay; no MoCoin is transferred.
        </p>
      </section>

      {/* Specialist services */}
      <section id="specialist" className="mx-auto mt-24 max-w-6xl scroll-mt-28">
        <p className="font-mono text-sm uppercase tracking-[0.2em] text-blue-300">Specialist services</p>
        <h2 className="mt-4 max-w-3xl text-3xl font-bold sm:text-5xl">Security, smart contracts and business accounts.</h2>
        <div className="mt-10 grid gap-6 lg:grid-cols-3">
          {SPECIALIST_SERVICES.map((service) => (
            <article key={service.slug} id={service.slug} className="flex scroll-mt-28 flex-col rounded-3xl border border-zinc-800 bg-zinc-950 p-7">
              <p className="font-mono text-sm uppercase tracking-[0.18em] text-blue-300">{service.eyebrow}</p>
              <h3 className="mt-3 text-3xl font-bold">{service.name}</h3>
              {service.from ? (
                <MoCoinAmount mocoin={service.from} size="plan" from />
              ) : (
                <>
                  <p className="mt-5 text-4xl font-bold">Coming soon</p>
                  <p className="mt-2 min-h-7 text-lg text-zinc-300">Join the early access list</p>
                </>
              )}
              <p className="mt-6 font-mono leading-7 text-zinc-300">{service.summary}</p>
              <ul className="mt-5 flex-1 space-y-3 text-zinc-300">
                {service.includes.map((item) => (
                  <li key={item} className="flex gap-3 leading-6">
                    <span aria-hidden="true" className="mt-2 h-2 w-2 shrink-0 rounded-full bg-mo-gradient" />
                    {item}
                  </li>
                ))}
              </ul>
              <Link href={service.cta.href} className="mt-8 rounded-full bg-white px-6 py-4 text-center font-bold text-black transition hover:bg-blue-200">
                {service.cta.label}
              </Link>
              {service.more && (
                <Link href={service.more.href} className="mt-3 py-2 text-center text-blue-300 underline underline-offset-4">
                  {service.more.label}
                </Link>
              )}
            </article>
          ))}
        </div>
        <p className="mt-6 font-mono text-sm leading-6 text-zinc-400">
          Ank is not yet available, is not a bank and is not accepting deposits. Its features, including quantum-safe encryption, are planned and may change before launch.
        </p>
      </section>

      {/* Single sessions */}
      <section id="sessions" className="mx-auto mt-24 max-w-6xl scroll-mt-28">
        <p className="font-mono text-sm uppercase tracking-[0.2em] text-blue-300">Single sessions</p>
        <h2 className="mt-4 max-w-3xl text-3xl font-bold sm:text-5xl">Need one focused conversation?</h2>
        <p className="mt-4 max-w-3xl font-mono leading-7 text-zinc-400">Book a virtual call (Google Meet). Pay by card, PayPal or Bitcoin when you book.</p>
        <ul className="mt-8 divide-y divide-zinc-800 overflow-hidden rounded-3xl border border-zinc-800 bg-zinc-950">
          {sessions.map((session) => (
            <li key={session.key}>
              <Link href="/book" className="group flex flex-col gap-3 p-6 sm:flex-row sm:items-center sm:justify-between sm:px-8">
                <span>
                  <span className="block text-xl font-bold group-hover:text-blue-200">{session.name}</span>
                  <span className="mt-1 block font-mono text-sm leading-6 text-zinc-400">{session.description}</span>
                </span>
                <span className="flex shrink-0 items-center gap-4 font-mono text-sm">
                  <span className="text-zinc-500">{session.minutes} min</span>
                  <span className="text-lg text-white"><MoCoinAmount mocoin={session.mocoin} /></span>
                  <span aria-hidden="true" className="text-zinc-500 transition-transform group-hover:translate-x-1">→</span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </section>

      {/* How it works */}
      <section id="how-it-works" className="mx-auto mt-24 max-w-6xl scroll-mt-28 rounded-3xl bg-white p-8 text-black sm:p-12">
        <div className="grid gap-10 lg:grid-cols-[1.1fr_.9fr]">
          <div>
            <p className="font-mono text-sm uppercase tracking-[0.2em] text-purple-700">How it works</p>
            <h2 className="mt-4 text-3xl font-bold sm:text-5xl">Start with the problem, not a predetermined solution.</h2>
            <p className="mt-4 max-w-xl font-mono leading-7 text-zinc-700">Tell us what is happening, what it is costing the business, and what a good outcome looks like. We take it from there.</p>
          </div>
          <ol className="space-y-5 font-mono text-zinc-700">
            {PROCESS.map(([step, description], index) => (
              <li key={step}>
                <strong className="text-black">
                  0{index + 1} — {step}:
                </strong>{" "}
                {description}
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* FAQ */}
      <section id="faq" className="mx-auto mt-24 max-w-4xl scroll-mt-28">
        <h2 className="text-3xl font-bold sm:text-5xl">Common questions</h2>
        <div className="mt-8 divide-y divide-zinc-800 border-y border-zinc-800">
          {SERVICE_FAQS.map(([question, answer]) => (
            <details key={question} className="group py-6">
              <summary className="flex cursor-pointer list-none items-start justify-between gap-4 text-xl font-bold">
                {question}
                <span aria-hidden="true" className="text-zinc-500 transition-transform group-open:rotate-45">+</span>
              </summary>
              <p className="mt-3 font-mono leading-7 text-zinc-400">{answer}</p>
            </details>
          ))}
        </div>
      </section>

      {/* Ecosystem pointer + CTA */}
      <section className="mx-auto mt-24 max-w-5xl text-center">
        <div className="rounded-3xl bg-mo-gradient p-[1.5px]">
          <div className="rounded-[calc(1.5rem-1.5px)] bg-zinc-950 px-6 py-14">
            <h2 className="text-3xl font-bold sm:text-5xl">What is your most expensive bottleneck?</h2>
            <p className="mx-auto mt-4 max-w-2xl font-mono leading-7 text-zinc-400">
              A practical 30-minute conversation. No obligation. Looking for finance, legal or real estate services? See each branch&apos;s service areas in the{" "}
              <Link href="/#about" className="text-blue-300 underline underline-offset-4">
                Mo ecosystem
              </Link>
              .
            </p>
            <Link href="/book" className="mt-8 inline-block rounded-full bg-white px-7 py-4 font-bold text-black hover:bg-blue-200">
              Book a free strategy call
            </Link>
          </div>
        </div>
      </section>
    </main>
  );
}
