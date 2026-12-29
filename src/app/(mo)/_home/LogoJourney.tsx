"use client";
import { useEffect, useRef, useState } from "react";
import { goToProject, projectId } from "@/lib/goToProject";
import { countSky } from "@/lib/skyEvents";
import { STAR_PROJECTS } from "@/lib/moStars";
import { arriveByStar, departByStar, reducedMotion } from "@/lib/starHandoff";
import { MenuLines, openMenu } from "../components/MoMenu";
import { LOGO_HEIGHT, LOGO_LINES, LOGO_STARS, LOGO_WIDTH, LogoGhost } from "../components/moConstellation";

// One Mo logo for the whole home page. The logo has three places: the hero,
// the top left corner and, on phones, the centre button of the bottom bar.
// Instead of showing in all three, it travels between them with the scroll:
// it breaks up into its constellation, the stars fly to the next place one
// after another, and the logo forms again there. Based on the 2027 Outlook's
// night sky (feed/[id]/NightSky.tsx).
//
// The places are the images marked data-mo-dock="hero" | "header" | "footer"
// (page.tsx, Header.tsx, mobile_footer.tsx). They are measured on every frame
// but not shown on this page; a faint constellation (LogoGhost) marks them.
// While the logo is in the hero, its stars lead to the Mo ecosystem's projects
// further down the page (src/lib/moStars.ts).
//
// Other pages don't render this component, so their logos show as usual.
//
// With "reduce motion" on there is no flight: the logo is simply shown at
// whichever place it has reached.

// Header and footer logos are hidden from the first paint. The hero's own
// image stays until the travelling logo takes over, so it shows without JS.
const CSS = `
[data-project-lit],[id^="project-"]:target{border-radius:20px;animation:project-lit 3.6s ease-out}
@keyframes project-lit{0%,70%{outline:2px solid #8743f7;outline-offset:8px;box-shadow:0 0 0 8px rgba(135,67,247,.14),0 0 60px rgba(135,67,247,.5)}100%{outline:2px solid transparent;outline-offset:14px;box-shadow:0 0 0 8px transparent,0 0 60px transparent}}

[data-mo-dock="header"],[data-mo-dock="footer"],html[data-mo-journey] [data-mo-dock="hero"]{opacity:0}
.mo-dock-ghost{display:block!important}
`;

type Box = { x: number; y: number; w: number };
type Leg = { from: Box; to: Box; t: number; fromLight: number; toLight: number; bow: number };

const RATIO = LOGO_HEIGHT / LOGO_WIDTH;
// How much later the last star leaves than the first, as a share of the leg.
const STAGGER = 0.35;
const CORNER_TOP = 14; // the corner badge, once the header has scrolled away
const BADGE_PAD = 6;

const clamp = (value: number) => Math.max(0, Math.min(1, value));
const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const ease = (t: number) => t * t * (3 - 2 * t);

// Where the logo is drawn inside a place's image (object-fit: contain).
function logoBox(rect: DOMRect): Box {
  const w = Math.min(rect.width, rect.height / RATIO);
  return { x: rect.left + (rect.width - w) / 2, y: rect.top + (rect.height - w * RATIO) / 2, w };
}

export default function LogoJourney() {
  const rootRef = useRef<HTMLDivElement>(null);
  const badgeRef = useRef<HTMLButtonElement>(null);
  const lightRef = useRef<HTMLImageElement>(null);
  const darkRef = useRef<HTMLImageElement>(null);
  const linesRef = useRef<(SVGLineElement | null)[]>([]);
  const starsRef = useRef<(SVGCircleElement | null)[]>([]);
  const [pointed, setPointed] = useState<number | null>(null); // the star being pointed at
  const linksRef = useRef<(HTMLAnchorElement | null)[]>([]);

  useEffect(() => {
    const root = rootRef.current;
    const badge = badgeRef.current;
    const light = lightRef.current;
    const dark = darkRef.current;
    if (!root || !badge || !light || !dark) return;
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");

    let frame = 0;
    // Progress of each leg, eased towards the scroll so a mouse wheel's
    // steps don't make the stars jump.
    let first = -1;
    let second = -1;

    const dock = (name: string) => {
      const element = document.querySelector<HTMLElement>(`[data-mo-dock="${name}"]`);
      const rect = element?.getBoundingClientRect();
      return rect && rect.width > 0 ? logoBox(rect) : null;
    };

    const render = () => {
      frame = 0;
      const hero = dock("hero");
      const header = dock("header");
      const footer = dock("footer");
      if (!hero || !header) return;
      const corner: Box = { x: header.x, y: CORNER_TOP + BADGE_PAD, w: header.w };

      const vh = window.innerHeight;
      const scroll = window.scrollY;
      const end = document.documentElement.scrollHeight - vh;
      // Hero to corner while the hero is still behind the logo; corner to the
      // bottom bar over the last screen of the page.
      const firstTarget = clamp((scroll - 10) / Math.min(vh * 0.6, 480));
      const secondTarget = footer ? clamp((scroll - (end - vh * 0.9)) / (vh * 0.9 - 40)) : 0;

      const still = motion.matches;
      if (still) {
        first = Math.round(firstTarget);
        second = Math.round(secondTarget);
      } else if (first < 0) {
        first = firstTarget;
        second = secondTarget;
      } else {
        first = Math.abs(firstTarget - first) < 0.002 ? firstTarget : mix(first, firstTarget, 0.18);
        second = Math.abs(secondTarget - second) < 0.002 ? secondTarget : mix(second, secondTarget, 0.18);
      }

      const leg: Leg =
        second > 0 && footer
          ? { from: corner, to: footer, t: second, fromLight: 0, toLight: 0, bow: -0.18 }
          : { from: hero, to: corner, t: first, fromLight: 1, toLight: 0, bow: -0.16 };
      const { from, to, t } = leg;

      // The letters: gone soon after leaving, back just before landing.
      const leaving = t < 0.5;
      const letters = leaving ? 1 - clamp(t / 0.16) : clamp((t - 0.84) / 0.16);
      const place = leaving ? from : to;
      const isLight = (leaving ? leg.fromLight : leg.toLight) === 1;
      for (const [image, shown] of [[light, isLight], [dark, !isLight]] as const) {
        image.style.opacity = shown ? String(letters) : "0";
        image.style.width = `${place.w}px`;
        image.style.height = `${place.w * RATIO}px`;
        image.style.transform = `translate(${place.x}px, ${place.y}px)`;
      }

      // The white badge behind the logo is the menu button. It stays in the
      // corner, with a faint constellation in it, when the logo goes on to the
      // bottom bar.
      const atCorner = place === corner;
      const badgeSize = corner.w + BADGE_PAD * 2;
      badge.style.width = badge.style.height = `${badgeSize}px`;
      badge.style.transform = `translate(${corner.x - BADGE_PAD}px, ${corner.y + (corner.w * RATIO - badgeSize) / 2}px)`;
      const shown = second > 0 ? 1 : atCorner ? letters : 0;
      badge.style.opacity = String(shown);
      badge.style.visibility = shown > 0.5 ? "visible" : "hidden";
      badge.style.setProperty("--ghost", String(atCorner ? 0.45 * (1 - letters) : 0.45));

      // The stars, each a little behind the one before, on a curved path.
      const flight = Math.sin(clamp(t) * Math.PI);
      const dx = to.x - from.x;
      const dy = to.y - from.y;
      const points = LOGO_STARS.map(([sx, sy, sr], index) => {
        const own = ease(clamp(t * (1 + STAGGER) - (STAGGER * index) / (LOGO_STARS.length - 1)));
        const arc = Math.sin(own * Math.PI) * leg.bow;
        const scale = mix(from.w, to.w, own) / LOGO_WIDTH;
        return {
          x: mix(from.x, to.x, own) + sx * scale - dy * arc,
          y: mix(from.y, to.y, own) + sy * scale + dx * arc,
          r: Math.max(sr * scale, 2.4 * flight),
        };
      });
      // White over the dark hero, Mo purple over the light page; the logo's
      // own colour where it lands.
      const color = leg.fromLight ? (t < 0.84 ? "#ffffff" : "#1e1e1e") : flight > 0.45 ? "#9a63fa" : "#1e1e1e";
      root.style.color = color;
      points.forEach((point, index) => {
        const star = starsRef.current[index];
        star?.setAttribute("cx", point.x.toFixed(2));
        star?.setAttribute("cy", point.y.toFixed(2));
        star?.setAttribute("r", point.r.toFixed(2));
      });
      LOGO_LINES.forEach(([a, b], index) => {
        const line = linesRef.current[index];
        line?.setAttribute("x1", points[a].x.toFixed(2));
        line?.setAttribute("y1", points[a].y.toFixed(2));
        line?.setAttribute("x2", points[b].x.toFixed(2));
        line?.setAttribute("y2", points[b].y.toFixed(2));
      });

      // The projects' stars can be used while the logo is whole in the hero.
      const inHero = second === 0 && first < 0.02;
      STAR_PROJECTS.forEach(({ star }, index) => {
        const link = linksRef.current[index];
        if (!link) return;
        link.style.transform = `translate(${points[star].x}px, ${points[star].y}px) translate(-50%, -50%)`;
        link.style.visibility = inHero ? "visible" : "hidden";
      });

      root.style.visibility = "visible";
      document.documentElement.setAttribute("data-mo-journey", "");
      if (!still && (first !== firstTarget || second !== secondTarget)) request();
    };
    const request = () => {
      if (!frame) frame = requestAnimationFrame(render);
    };

    // The page's height changes as images load and when the bottom bar
    // replaces the footer on phones.
    const observer = new ResizeObserver(request);
    observer.observe(document.body);
    window.addEventListener("scroll", request, { passive: true });
    window.addEventListener("resize", request);
    motion.addEventListener("change", request);
    request();
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      window.removeEventListener("scroll", request);
      window.removeEventListener("resize", request);
      motion.removeEventListener("change", request);
      document.documentElement.removeAttribute("data-mo-journey");
    };
  }, []);

  const starPoint = (index: number) => {
    const box = linksRef.current[index]?.getBoundingClientRect();
    return box && box.width ? { x: box.left + box.width / 2, y: box.top + box.height / 2 } : null;
  };

  // Opened by the star on Metaparlour: land it back on its place in the logo.
  useEffect(() => {
    arriveByStar(() => starPoint(STAR_PROJECTS.findIndex((project) => project.name === "Metaparlour")));
  }, []);

  // Metaparlour's link in the ecosystem section leaves by star.
  useEffect(() => {
    const leave = (event: MouseEvent) => {
      const link = (event.target as Element | null)?.closest?.<HTMLAnchorElement>("a[data-star-handoff]");
      if (!link || event.defaultPrevented || event.button || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || reducedMotion()) return;
      event.preventDefault();
      const box = link.getBoundingClientRect();
      // Opened with the keyboard, a click has no place of its own.
      departByStar(event.detail ? { x: event.clientX, y: event.clientY } : { x: box.left + 20, y: box.top + box.height / 2 }, `${new URL(link.href).origin}/?from=mo`);
    };
    document.addEventListener("click", leave);
    return () => document.removeEventListener("click", leave);
  }, []);

  // The stars are close together, so a tap goes to the nearest one.
  const nearest = (event: React.MouseEvent) => {
    let [best, distance] = [0, Infinity];
    STAR_PROJECTS.forEach((_, index) => {
      const point = starPoint(index);
      const away = point ? Math.hypot(point.x - event.clientX, point.y - event.clientY) : Infinity;
      if (away < distance) [best, distance] = [index, away];
    });
    return best;
  };
  const toProject = (event: React.MouseEvent, index: number) => {
    if (event.button || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    const { name } = STAR_PROJECTS[event.detail ? nearest(event) : index];
    setPointed(null);
    if (goToProject(name)) event.preventDefault();
    countSky("sky_project", name);
  };

  return (
    <>
      <style dangerouslySetInnerHTML={{ __html: CSS }} />
      {/* Above the page and the bottom bar (z-50), below the bar's newsletter window (z-100) and the header. */}
      <div ref={rootRef} className="pointer-events-none fixed inset-0 z-[60]" style={{ visibility: "hidden" }}>
        <button
          ref={badgeRef}
          type="button"
          onClick={openMenu}
          aria-label="Menu"
          aria-haspopup="dialog"
          className="pointer-events-auto absolute left-0 top-0 rounded-[32%] bg-white shadow-lg shadow-black/20"
          style={{ visibility: "hidden" }}
        >
          <LogoGhost className="absolute inset-0 m-auto h-10 w-10 text-[#8743f7]" style={{ opacity: "var(--ghost, 0)" }} />
          <MenuLines />
        </button>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img ref={lightRef} src="/mo-dark.png" alt="" className="absolute left-0 top-0 max-w-none drop-shadow-[0_0_30px_rgba(135,67,247,0.45)]" />
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img ref={darkRef} src="/mo.svg" alt="" className="absolute left-0 top-0 max-w-none" />
        <svg aria-hidden="true" className="absolute inset-0 h-full w-full overflow-visible">
          {LOGO_LINES.map((_, index) => (
            <line key={index} ref={(element) => { linesRef.current[index] = element; }} stroke="currentColor" strokeWidth={1.2} opacity={0.6} />
          ))}
          {LOGO_STARS.map((_, index) => (
            <circle key={index} ref={(element) => { starsRef.current[index] = element; }} fill="currentColor" />
          ))}
        </svg>
        {STAR_PROJECTS.map((project, index) => (
          <a
            key={project.name}
            ref={(element) => { linksRef.current[index] = element; }}
            href={`#${projectId(project.name)}`}
            onClick={(event) => toProject(event, index)}
            onPointerMove={(event) => event.pointerType === "mouse" && setPointed(nearest(event))}
            onPointerLeave={() => setPointed(null)}
            aria-label={`${project.name}: show it in the Mo ecosystem`}
            className="group pointer-events-auto absolute left-0 top-0 flex h-11 w-11 items-center justify-center rounded-full"
            style={{ visibility: "hidden", zIndex: pointed === index ? 1 : undefined }}
          >
            <span aria-hidden="true" className="absolute h-3 w-3 rounded-full bg-purple-400/60 motion-safe:animate-ping motion-reduce:opacity-60" style={{ animationDuration: "3s", animationDelay: `${-0.9 * index}s` }} />
            <span aria-hidden="true" className={`relative h-1.5 w-1.5 rounded-full bg-white shadow-[0_0_0_1.5px_#8743f7,0_0_10px_2px_rgba(163,114,251,0.8)] transition-transform ${pointed === index ? "scale-[1.8]" : ""}`} />
            <span aria-hidden="true" className={`pointer-events-none absolute bottom-full whitespace-nowrap rounded-full bg-white px-3 py-1.5 text-xs font-semibold text-[#1e1e1e] transition-opacity group-focus-visible:opacity-100 ${pointed === index ? "opacity-100" : "opacity-0"}`}>
              {project.name}
            </span>
          </a>
        ))}
      </div>
    </>
  );
}
