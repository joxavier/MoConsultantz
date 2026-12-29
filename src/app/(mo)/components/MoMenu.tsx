"use client";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { goToProject, projectId } from "@/lib/goToProject";
import { STAR_PROJECTS } from "@/lib/moStars";
import { openSky } from "@/lib/skyEvents";
import { reducedMotion } from "@/lib/starHandoff";

// The site's menu: a table of contents that slides in from the left. It is
// opened by the Mo logo in the top left corner, which is the header's tile
// (MoTile) and, once the home page is scrolled, LogoJourney's corner badge.

const OPEN_MENU = "mo:open-menu";
export const openMenu = () => window.dispatchEvent(new Event(OPEN_MENU));

const SECTIONS = [
  { id: "top", label: "Home" },
  { id: "vibes", label: "From Vibes" },
  { id: "approach", label: "How we work" },
  { id: "about", label: "About Mo" },
  { id: "services", label: "Our three branches" },
  { id: "mo", label: "Everything we build" },
  { id: "mocoin", label: "MoCoin, live" },
  { id: "contact", label: "Free strategy call" },
];
const PAGES = [
  { href: "/plans", label: "Services & plans" },
  { href: "/book", label: "Book a free call" },
  { href: "/feed", label: "Vibes, our articles" },
  { href: "/vestmentz/mocoin", label: "MoVestmentz" },
];

// The three lines that mark the logo as the menu.
export const MenuLines = () => (
  <span aria-hidden="true" className="absolute -bottom-1.5 -right-1.5 flex h-5 w-5 flex-col items-center justify-center gap-[3px] rounded-full bg-[#8743f7] shadow-md">
    {[0, 1, 2].map((line) => (
      <span key={line} className="h-[1.5px] w-2.5 rounded-full bg-white" />
    ))}
  </span>
);

export default function MoMenu() {
  const [open, setOpen] = useState(false);
  const [site, setSite] = useState(""); // modevz.ca's address, on the subdomains
  const [onHome, setOnHome] = useState(false);
  const [current, setCurrent] = useState("");
  const panelRef = useRef<HTMLDivElement>(null);
  const returnTo = useRef<HTMLElement | null>(null);

  useEffect(() => {
    const show = () => {
      returnTo.current = document.activeElement as HTMLElement | null;
      setSite(/\.modevz\.(ca|com)$/.test(window.location.hostname) ? "https://modevz.ca" : "");
      const home = !!document.querySelector("main.home");
      setOnHome(home);
      // The section being read: the last one to have passed the upper part of the screen.
      const passed = home ? SECTIONS.filter(({ id }) => id !== "top" && (document.getElementById(id)?.getBoundingClientRect().top ?? Infinity) < window.innerHeight * 0.4) : [];
      setCurrent(home ? passed[passed.length - 1]?.id ?? "top" : "");
      setOpen(true);
    };
    window.addEventListener(OPEN_MENU, show);
    return () => window.removeEventListener(OPEN_MENU, show);
  }, []);

  useEffect(() => {
    if (!open) return;
    const { overflow } = document.body.style;
    document.body.style.overflow = "hidden";
    panelRef.current?.focus({ preventScroll: true });
    return () => {
      document.body.style.overflow = overflow;
    };
  }, [open]);

  const close = (giveBackFocus = true) => {
    setOpen(false);
    if (giveBackFocus) returnTo.current?.focus?.({ preventScroll: true });
  };

  const plain = (event: React.MouseEvent) => !(event.button || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey);
  // On the home page: close, then scroll there. Elsewhere the link does it.
  const scrollTo = (event: React.MouseEvent, go: () => void) => {
    if (!plain(event)) return;
    if (onHome) {
      event.preventDefault();
      window.setTimeout(go, 60); // once the page can scroll again
    }
    close(false);
  };
  const toSection = (id: string) => () => {
    const behavior = reducedMotion() ? "instant" : "smooth";
    const top = id === "top" ? 0 : (document.getElementById(id)?.getBoundingClientRect().top ?? 0) + window.scrollY - 24;
    window.scrollTo({ top, behavior });
  };

  const onKey = (event: React.KeyboardEvent) => {
    if (event.key === "Escape") return close();
    if (event.key !== "Tab") return;
    // Keep the focus inside the menu.
    const stops = Array.from(panelRef.current?.querySelectorAll<HTMLElement>("a[href], button") ?? []);
    const [firstStop, lastStop] = [stops[0], stops[stops.length - 1]];
    if (event.shiftKey ? document.activeElement === firstStop || document.activeElement === panelRef.current : document.activeElement === lastStop) {
      event.preventDefault();
      (event.shiftKey ? lastStop : firstStop)?.focus();
    }
  };

  const heading = "text-xs font-semibold uppercase tracking-[0.18em] text-white/60";
  // Above everything of the page, and of the sky tracker (z-2000).
  return (
    <div
      data-sky-ui=""
      data-sky-controls=""
      className={`fixed inset-0 z-[2100] ${open ? "visible" : "invisible transition-[visibility] duration-300 motion-reduce:duration-0"}`}
      style={{ fontFamily: "Inter, ui-sans-serif, system-ui, sans-serif" }}
    >
      <div aria-hidden="true" onClick={() => close()} className={`absolute inset-0 bg-black/55 transition-opacity duration-300 motion-reduce:duration-0 ${open ? "opacity-100" : "opacity-0"}`} />
      <div
        ref={panelRef}
        id="mo-menu"
        role="dialog"
        aria-modal="true"
        aria-label="Menu"
        tabIndex={-1}
        onKeyDown={onKey}
        className={`absolute inset-y-0 left-0 flex w-[min(26rem,90vw)] flex-col overflow-y-auto overscroll-contain bg-[#0b0b14]/95 text-white shadow-2xl outline-none backdrop-blur-md transition-transform duration-300 ease-out motion-reduce:duration-0 ${open ? "translate-x-0" : "-translate-x-full"}`}
      >
        <div className="flex items-center justify-between px-7 pt-6">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/mo-dark.png" alt="Mo" width={837} height={768} className="h-auto w-14" />
          <button type="button" onClick={() => close()} aria-label="Close menu" className="flex h-11 w-11 items-center justify-center rounded-full bg-white/10 text-2xl leading-none hover:bg-white/20">
            ×
          </button>
        </div>

        <nav aria-label="Main" className="flex-1 space-y-9 px-7 py-8">
          <section>
            <h2 className={heading}>Contents</h2>
            <ol className="mt-3">
              {SECTIONS.map(({ id, label }, index) => (
                <li key={id}>
                  <Link
                    href={id === "top" ? `${site}/` : `${site}/#${id}`}
                    onClick={(event) => scrollTo(event, toSection(id))}
                    aria-current={current === id ? "location" : undefined}
                    className={`flex items-baseline gap-4 border-b border-white/10 py-3 text-lg font-semibold hover:text-purple-300 ${current === id ? "text-purple-300" : ""}`}
                  >
                    <span aria-hidden="true" className="w-6 text-xs font-medium tabular-nums text-white/50">
                      {String(index + 1).padStart(2, "0")}
                    </span>
                    {label}
                  </Link>
                </li>
              ))}
            </ol>
          </section>

          <section>
            <h2 className={heading}>The Mo ecosystem</h2>
            {/* The ten stars of the logo, on one line. */}
            <ul className="relative mt-3 before:absolute before:bottom-6 before:left-[5px] before:top-6 before:w-px before:bg-purple-400/40">
              {STAR_PROJECTS.map(({ name, about, url }) => (
                <li key={name} className="flex items-center gap-3">
                  <Link href={`${site}/#${projectId(name)}`} onClick={(event) => scrollTo(event, () => goToProject(name))} className="group flex min-w-0 flex-1 items-center gap-5 py-2.5">
                    <span aria-hidden="true" className="relative h-[11px] w-[11px] shrink-0 rounded-full border-2 border-[#8743f7] bg-white transition-shadow group-hover:shadow-[0_0_14px_4px_rgba(163,114,251,0.8)]" />
                    <span className="min-w-0">
                      <span className="block font-semibold group-hover:text-purple-300">{name}</span>
                      <span className="block truncate text-xs text-white/60">{about}</span>
                    </span>
                  </Link>
                  <a href={url} aria-label={`Visit ${name}`} className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-white/60 hover:bg-white/10 hover:text-white">
                    <span aria-hidden="true">↗</span>
                  </a>
                </li>
              ))}
            </ul>
          </section>

          <section>
            <h2 className={heading}>Pages</h2>
            <ul className="mt-3 flex flex-wrap gap-2">
              {PAGES.map(({ href, label }) => (
                <li key={href}>
                  <Link href={`${site}${href}`} onClick={() => close(false)} className="block rounded-full border border-white/30 px-4 py-2.5 text-sm font-semibold hover:bg-white/10">
                    {label}
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        </nav>

        <div className="px-7 pb-8" style={{ paddingBottom: "max(2rem, env(safe-area-inset-bottom))" }}>
          <button
            type="button"
            onClick={() => {
              close(false);
              // Already on: the sky just needs the menu out of its way.
              if (!document.querySelector("[data-sky-layer]")) openSky();
            }}
            className="w-full rounded-full bg-mo-gradient px-6 py-3.5 font-semibold hover:opacity-90"
          >
            See Mo in your sky
          </button>
        </div>
      </div>
    </div>
  );
}
