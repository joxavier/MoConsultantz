"use client";

import { useEffect, useRef, useState } from "react";
import { useTheme } from "next-themes";
import Image from "next/image";
import Link from "next/link";
import Highlights from "./Highlights";
import HighlightReel from "./HighlightReel";
import type { HighlightReel as Reel } from "@/lib/socialReel";
import BookingModal from "../_shared/BookingModal";
import FaqSection, { type Faq } from "../_shared/FaqSection";
import { StarMap } from "../../../_home/StarMap";
import { openSky } from "@/lib/skyEvents";
import {
  FaLinkedin,
  FaXTwitter,
  FaInstagram,
  FaFacebook,
  FaTiktok,
  FaSpotify,
  FaYoutube,
  FaSnapchat,
  FaGithub,
  FaStackOverflow,
  FaReddit,
  FaPinterest,
} from "react-icons/fa6";

interface PersonalPageClientProps {
  highlights: any; // Replace with your explicit type if available
  faqs: Faq[];
  reel: Reel;
}


export default function PersonalPageClient({ highlights, faqs, reel }: PersonalPageClientProps) {
  const [showBookingForm, setShowBookingForm] = useState(false);
  const [showAllSocials, setShowAllSocials] = useState(false);
  const moreInfoRef = useRef<HTMLDivElement>(null);
  const { resolvedTheme, setTheme } = useTheme();
  // The theme is only known in the browser; render the toggle after mount.
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);

  const handleSaveContact = () => {
    const contact = {
      name: "Joshua Xavier",
      company: "MoDevz",
      phone: "+1-647-687-1183",
      website: "https://josh.modevz.ca",
    };

    const vCard = `BEGIN:VCARD
VERSION:3.0
FN:${contact.name}
ORG:${contact.company}
TEL:${contact.phone}
URL:${contact.website}
END:VCARD`;

    const blob = new Blob([vCard], { type: "text/vcard" });
    const url = window.URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "Josh-Xavier-MoDevz-contact.vcf";
    link.click();
    window.URL.revokeObjectURL(url);
  };

  const scrollToMoreInfo = () => {
    moreInfoRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  const socialLinks = [
    { name: "LinkedIn", url: "https://www.linkedin.com/in/joxavier-3299/", icon: FaLinkedin },
    { name: "X", url: "https://x.com/joshuax47", icon: FaXTwitter },
    { name: "Instagram", url: "https://www.instagram.com/joshuax32/", icon: FaInstagram },
    { name: "GitHub", url: "https://github.com/joxavier", icon: FaGithub },
    { name: "YouTube", url: "https://www.youtube.com/@realJMOJX", icon: FaYoutube },
    { name: "Facebook", url: "https://www.facebook.com/Joshuax47", icon: FaFacebook },
    { name: "TikTok", url: "https://www.tiktok.com/@jmojx", icon: FaTiktok },
    { name: "Spotify", url: "https://open.spotify.com/user/mangoesrmyfav", icon: FaSpotify },
    { name: "Snapchat", url: "https://www.snapchat.com/@jmojx", icon: FaSnapchat },
    { name: "Stack Overflow", url: "https://stackoverflow.com/users/18236982/joshua-xavier", icon: FaStackOverflow },
    { name: "Reddit", url: "https://www.reddit.com/user/joxavier99/", icon: FaReddit },
    { name: "Pinterest", url: "https://ca.pinterest.com/joshuax47/", icon: FaPinterest },
    { name: "Metaparlour", url: "https://jmojx.metaparlour.io/", image: "https://metaparlour.io/favicon.ico" },
  ];

  const visibleLinks = showAllSocials ? socialLinks : socialLinks.slice(0, 5);
  const isDark = mounted && resolvedTheme === "dark";

  const pill = "inline-flex w-full items-center justify-center gap-2 rounded-full px-6 py-4 text-base font-semibold transition-all sm:w-auto";

  return (
    <div className="jx min-h-screen bg-[var(--jx-bg)] text-[var(--jx-ink)] transition-colors">
      {/* Colours follow the site's light/dark theme (next-themes puts "dark" on <html>). */}
      <style
        dangerouslySetInnerHTML={{
          __html: `
.jx{--jx-bg:#f7f7fb;--jx-bg2:#ffffff;--jx-card:#ffffff;--jx-ink:#15151c;--jx-muted:#55576b;--jx-line:#e2e3ee;--jx-accent:#3557d6;--jx-purple:#7a2bd6;--jx-soft:rgba(53,87,214,.07);--jx-hero:linear-gradient(135deg,#eef0ff 0%,#f7f7fb 55%,#ece4ff 100%)}
html.dark .jx{--jx-bg:#0b0b10;--jx-bg2:#121219;--jx-card:#17171f;--jx-ink:#f4f4f8;--jx-muted:#a9abbd;--jx-line:#2a2a36;--jx-accent:#7b93ff;--jx-purple:#b58cff;--jx-soft:rgba(123,147,255,.1);--jx-hero:linear-gradient(135deg,#000 0%,#15151d 50%,#2d1b69 100%)}
.jx .jx-logo{filter:invert(1)}
`,
        }}
      />

      {/* Hero: the Mo logo under the visitor's live night sky (the same sky as
          the home page), with the photo overlapping its bottom edge. Dark in
          both themes, like the home page's hero. */}
      <section className="relative isolate flex h-[46vh] min-h-[320px] items-center justify-center overflow-hidden bg-[#06060c] px-6 pb-16 pt-[110px] sm:h-[48vh] sm:pb-20 lg:h-[52vh]">
        <div aria-hidden="true" className="absolute inset-0 -z-10 bg-[radial-gradient(ellipse_at_top_left,rgba(60,165,222,0.35),transparent_55%),radial-gradient(ellipse_at_bottom_right,rgba(135,67,247,0.4),transparent_55%)]" />
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10">
          <StarMap />
        </div>
        <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 bottom-0 -z-10 h-24 bg-gradient-to-b from-transparent to-[var(--jx-bg)]" />
        <button
          type="button"
          onClick={openSky}
          className="absolute left-4 top-[120px] rounded-full border border-purple-300/50 bg-purple-500/20 px-3 py-1.5 text-xs font-semibold text-white backdrop-blur hover:bg-purple-500/35 sm:left-8"
        >
          ✦ See Mo in your sky
        </button>
        <div className="relative h-full w-full max-w-3xl">
          <Image src="/mo.svg" alt="MoDevz logo: Where Small Business Happens" fill priority className="jx-logo object-contain p-4" />
        </div>
        {mounted && (
          <button
            type="button"
            onClick={() => setTheme(isDark ? "light" : "dark")}
            aria-label={`Switch to ${isDark ? "light" : "dark"} mode`}
            title={`Switch to ${isDark ? "light" : "dark"} mode`}
            className="absolute right-4 top-[116px] flex h-10 w-10 items-center justify-center rounded-full border border-[var(--jx-line)] bg-[var(--jx-card)] text-[var(--jx-ink)] shadow-sm sm:right-8"
          >
            {isDark ? (
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
                <circle cx="12" cy="12" r="4" />
                <path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M4.93 19.07l1.41-1.41M17.66 6.34l1.41-1.41" />
              </svg>
            ) : (
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z" />
              </svg>
            )}
          </button>
        )}
      </section>

      {/* Profile */}
      <section className="relative px-5 pb-14 text-center sm:px-8">
        <div className="mx-auto -mt-16 h-32 w-32 rounded-full bg-gradient-to-br from-[#8a2be2] to-[#4169e1] p-1 shadow-xl sm:-mt-20 sm:h-36 sm:w-36">
          <Image src="/hero.jpg" alt="Joshua Xavier" width={144} height={144} className="h-full w-full rounded-full object-cover" priority />
        </div>

        <h1 className="mt-5 text-3xl font-bold tracking-tight sm:text-4xl">Joshua Xavier</h1>
        <p className="mt-1 text-lg font-medium text-[var(--jx-muted)] sm:text-xl">Technical Consultant &amp; Software Developer</p>
        <p className="mt-1 text-[var(--jx-muted)]">Mo — Where Small Business Happens</p>

        {/* Social links */}
        <div className="mx-auto mt-8 max-w-3xl">
          <div className="flex flex-wrap justify-center gap-x-5 gap-y-4">
            {visibleLinks.map((social) => (
              <a key={social.name} href={social.url} target="_blank" rel="noopener noreferrer" aria-label={social.name} className="group flex w-16 flex-col items-center gap-2">
                <span className="flex h-14 w-14 items-center justify-center rounded-full border border-[var(--jx-line)] bg-[var(--jx-card)] transition-all duration-300 group-hover:scale-105 group-hover:border-[var(--jx-accent)]">
                  {social.image ? (
                    <img src={social.image} alt="" className="h-7 w-7 object-contain" />
                  ) : social.icon ? (
                    <social.icon className="h-6 w-6 text-[var(--jx-muted)] transition-colors group-hover:text-[var(--jx-accent)]" />
                  ) : null}
                </span>
                <span className="text-xs font-medium text-[var(--jx-muted)] group-hover:text-[var(--jx-ink)]">{social.name}</span>
              </a>
            ))}
          </div>
          {socialLinks.length > 5 && (
            <button
              type="button"
              onClick={() => setShowAllSocials((prev) => !prev)}
              className="mt-5 rounded-full border border-[var(--jx-line)] bg-[var(--jx-card)] px-5 py-2 text-sm font-medium hover:border-[var(--jx-accent)]"
            >
              {showAllSocials ? "Show less" : `View all ${socialLinks.length}`}
            </button>
          )}
        </div>

        {/* Actions: stacked on phones, in a row from tablet up */}
        <div className="mx-auto mt-9 flex max-w-sm flex-col gap-3 sm:max-w-none sm:flex-row sm:justify-center">
          <button type="button" onClick={() => setShowBookingForm(true)} className={`${pill} bg-gradient-to-r from-[#8a2be2] to-[#4169e1] text-white shadow-lg hover:opacity-90`}>
            📅 Book a Free Consultation
          </button>
          <button type="button" onClick={handleSaveContact} className={`${pill} border-2 border-[var(--jx-accent)] text-[var(--jx-accent)] hover:bg-[var(--jx-soft)]`}>
            💾 Save Contact
          </button>
          <button type="button" onClick={scrollToMoreInfo} className={`${pill} border-2 border-[var(--jx-line)] hover:border-[var(--jx-ink)]`}>
            ℹ️ More Info
          </button>
        </div>
      </section>

      {/* Previously worked with + jmojx's top content (src/lib/socialReel.ts) */}
      <HighlightReel reel={reel} />

      {/* About */}
      <section ref={moreInfoRef} className="scroll-mt-24 bg-[var(--jx-bg2)] px-5 py-16 sm:px-8 sm:py-20">
        <div className="mx-auto max-w-5xl">
          <h2 className="bg-gradient-to-r from-[#8a2be2] to-[#4169e1] bg-clip-text text-center text-3xl font-bold text-transparent sm:text-4xl dark:from-[#b58cff] dark:to-[#7b93ff]">
            About Joshua Xavier
          </h2>

          <Highlights highlights={highlights} />

          <div className="grid gap-6 lg:grid-cols-[1.5fr_1fr]">
            <div className="space-y-5 rounded-3xl border border-[var(--jx-line)] bg-[var(--jx-card)] p-6 text-left leading-relaxed sm:p-9">
              <p>
                I am an entrepreneurial innovator passionate about leveraging next-generation technologies to fulfill evolving consumer needs.
                With a detail-oriented mindset and a commitment to excellence, I specialize in crafting interactive, client-centric digital
                solutions that drive real-world impact across key markets like <strong>Toronto, Ontario</strong> and <strong>San Francisco, California</strong>.
              </p>
              <p>
                My background in business and technology allows me to bridge strategy with execution—developing tools, systems, and custom
                software platforms that help small businesses scale effectively. I specialize in integrating secure blockchain applications,
                operational automation, and tailored AI components to optimize customer experiences and elevate efficiency.
              </p>
              <p>
                As the driving force behind <strong>MoDevz</strong>, I build platforms and tech stacks designed for long-term scalability.
                Whether architecting high-performance web applications or coordinating strategic digital infrastructures, my mission is
                centered on empowering small businesses to scale with purpose, clarity, and precision.
              </p>
            </div>

            <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-1">
              <div id="qualifications" className="rounded-3xl border border-[#8a2be2]/30 bg-[#8a2be2]/[0.07] p-6 text-left sm:p-7">
                <h3 className="text-xl font-semibold text-[var(--jx-purple)]">🎓 Education</h3>
                <p className="mt-3 leading-relaxed text-[var(--jx-muted)]">
                  Dual degrees in Business Administration and Computer Science with specialization across core technical matrices.
                </p>
                <h4 className="mt-5 text-sm font-semibold">Key courses</h4>
                <ul className="mt-2 list-disc space-y-1 pl-5 leading-relaxed text-[var(--jx-muted)]">
                  {["Cybersecurity for Web3", "Environmental Economics", "Game Theory and Digital Marketing"].map((course) => (
                    <li key={course}>{course}</li>
                  ))}
                </ul>
              </div>
              <div id="experience" className="rounded-3xl border border-[#4169e1]/30 bg-[#4169e1]/[0.07] p-6 text-left sm:p-7">
                <h3 className="text-xl font-semibold text-[var(--jx-accent)]">💼 Experience</h3>
                <p className="mt-3 leading-relaxed text-[var(--jx-muted)]">
                  Years of specialized technical consulting history encompassing custom web frameworks, software architecture, and decentralized applications.
                </p>
              </div>
            </div>
          </div>

          <div id="work" className="mt-14 scroll-mt-24">
            <h3 className="text-center text-2xl font-semibold">🛠️ Work</h3>
            <div className="mt-6 grid gap-4 md:grid-cols-2 lg:grid-cols-3">
              <a
                href="https://modevz.ca/vestmentz/smart-contracts#metaparlour"
                className="group block rounded-2xl border border-[var(--jx-line)] bg-[var(--jx-card)] p-6 text-left transition-colors hover:border-[var(--jx-accent)]"
              >
                <span className="block text-xs font-semibold uppercase tracking-wider text-[var(--jx-accent)]">Case study · MoDevz</span>
                <span className="mt-2 block text-lg font-semibold leading-snug">Metaparlour: smart contract development</span>
                <span className="mt-2 block text-sm leading-relaxed text-[var(--jx-muted)]">
                  How MoDevz builds Metaparlour&apos;s Solana token ($MP), its holder voting and its treasury design, and how far each part has got.
                </span>
                <span className="mt-3 inline-block text-sm font-semibold text-[var(--jx-accent)] group-hover:underline">Read the case study →</span>
              </a>
              <a
                href="https://modevz.ca/plans"
                className="group block rounded-2xl border border-[var(--jx-line)] bg-[var(--jx-card)] p-6 text-left transition-colors hover:border-[var(--jx-accent)]"
              >
                <span className="block text-xs font-semibold uppercase tracking-wider text-[var(--jx-accent)]">Technical consultant</span>
                <span className="mt-2 block text-lg font-semibold leading-snug">Strategy, software and security for small businesses</span>
                <span className="mt-2 block text-sm leading-relaxed text-[var(--jx-muted)]">
                  Technical clarity sprints, custom web applications, automation and AI components, and secure blockchain integrations through MoDevz.
                </span>
                <span className="mt-3 inline-block text-sm font-semibold text-[var(--jx-accent)] group-hover:underline">See plans and services →</span>
              </a>
              <a
                href="https://jmojx.metaparlour.io/"
                target="_blank"
                rel="noopener noreferrer"
                className="group block rounded-2xl border border-[var(--jx-line)] bg-[var(--jx-card)] p-6 text-left transition-colors hover:border-[var(--jx-accent)] md:col-span-2 lg:col-span-1"
              >
                <span className="block text-xs font-semibold uppercase tracking-wider text-[var(--jx-accent)]">Storefront · Metaparlour</span>
                <span className="mt-2 block text-lg font-semibold leading-snug">jmojx on Metaparlour</span>
                <span className="mt-2 block text-sm leading-relaxed text-[var(--jx-muted)]">
                  His ongoing work as a mannequin (model) on Metaparlour, helping sustain the platform&apos;s growth.
                </span>
                <span className="mt-3 inline-block text-sm font-semibold text-[var(--jx-accent)] group-hover:underline">Visit jmojx.metaparlour.io ↗</span>
              </a>
            </div>
          </div>

          <div id="hobbies" className="mt-14 scroll-mt-24">
            <h3 className="text-center text-2xl font-semibold">📷 Hobbies</h3>
            <div className="mt-6 grid gap-4 sm:grid-cols-2">
              <a
                href="https://www.instagram.com/mocliqz/"
                target="_blank"
                rel="noopener noreferrer"
                className="group flex items-center gap-4 rounded-2xl border border-[var(--jx-line)] bg-[var(--jx-card)] p-5 text-left transition-colors hover:border-[var(--jx-accent)]"
              >
                <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-[#f58529] via-[#dd2a7b] to-[#8134af] text-white">
                  <FaInstagram className="h-7 w-7" />
                </span>
                <span>
                  <span className="block text-lg font-semibold">Photography</span>
                  <span className="block text-sm text-[var(--jx-muted)]">Shots and stories on Instagram · @mocliqz</span>
                </span>
              </a>
            </div>
          </div>

          <div className="mt-14">
            <h3 className="text-center text-2xl font-semibold">✍️ Articles by Joshua Xavier</h3>
            <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {[
                { href: "/feed/12", title: "2027 Outlook: Canada's Economic Outlook", note: "Coming Jan 4, 2027" },
                { href: "/feed/11", title: "The Next Wave of Digital Adoption", note: "Coming May 6, 2027" },
                { href: "/feed/3", title: "From Ethereum to Exodus: Canada's Blockchain Boom—and Bust?" },
                { href: "/feed/6", title: "2026 Outlook: Canada's Post-Pandemic Economic Outlook" },
                { href: "/articles/tech-adoption-cycle", title: "Understanding the Technology Adoption Cycle" },
              ].map((post) => (
                <Link
                  key={post.href}
                  href={post.href}
                  className="block rounded-2xl border border-[var(--jx-line)] bg-[var(--jx-card)] p-5 text-left font-semibold leading-snug transition-colors hover:border-[var(--jx-accent)]"
                >
                  {post.note && <span className="mb-2 block text-xs font-semibold uppercase tracking-wider text-[var(--jx-accent)]">{post.note}</span>}
                  {post.title}
                </Link>
              ))}
            </div>
          </div>

          <div className="mx-auto max-w-3xl">
            <FaqSection faqs={faqs} />
          </div>

          <div className="mx-auto mt-14 max-w-3xl rounded-3xl border border-[#8a2be2]/30 bg-gradient-to-br from-[#8a2be2]/10 to-[#4169e1]/10 p-7 text-center sm:p-10">
            <h3 className="text-2xl font-semibold">🎯 Ready to Work Together?</h3>
            <p className="mx-auto mt-3 max-w-xl text-[var(--jx-muted)]">
              Book a free consultation to talk through your project. Pick a time that suits you and get a calendar invite right away.
            </p>
            <button type="button" onClick={() => setShowBookingForm(true)} className={`${pill} mt-6 bg-gradient-to-r from-[#8a2be2] to-[#4169e1] text-white hover:opacity-90`}>
              📅 Book a Free Consultation
            </button>
          </div>
        </div>
      </section>

      <BookingModal
        open={showBookingForm}
        onClose={() => setShowBookingForm(false)}
        host="joxavier"
        hostName="Joshua Xavier"
      />
    </div>
  );
}
