// The star that carries a visitor between modevz.ca and Metaparlour. Leaving,
// the page darkens to a night sky and the clicked star flies to the middle of
// the screen; the other site opens on that same sky with the star in the same
// spot, and flies it to its place in that site's logo. Browsers can't animate
// across two sites, so the matching sky and star are what join them.
//
// The address carries ?from=... so the arriving page knows to open on the sky:
// ARRIVAL_SCRIPT and ARRIVAL_CSS, in the page's <head>, cover it before the
// first paint. Without JavaScript, or with "reduce motion" on, it is a plain link.
//
// The same file is in both repositories (MoConsultantz: src/lib/starHandoff.ts,
// metaparlour-beta: lib/starHandoff.ts). Keep the sky, star and timing the same.

type Point = { x: number; y: number };

const SKY = "#06060c";
const STAR = "width:12px;height:12px;border-radius:50%;background:#fff;box-shadow:0 0 0 2px #8743f7,0 0 18px 6px rgba(163,114,251,.85)";
const EASE = "cubic-bezier(.6,0,.2,1)";
const COVERED = "data-star-arrival";

export const reducedMotion = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

// Covers the home page when it is opened by a star from the other site, but not
// when it is reloaded or returned to with Back or Forward.
export const arrivalScript = (from: string) =>
  `try{if(location.pathname==="/"&&new URLSearchParams(location.search).get("from")==="${from}"&&(performance.getEntriesByType("navigation")[0]||{}).type==="navigate"&&!matchMedia("(prefers-reduced-motion: reduce)").matches)document.documentElement.setAttribute("${COVERED}","")}catch(e){}`;

// Lifts by itself after a few seconds in case the page's own script never runs.
export const ARRIVAL_CSS = `html[${COVERED}]::before,html[${COVERED}]::after{content:"";position:fixed;z-index:2147483000;animation:star-cover-lift 0s 5s forwards}html[${COVERED}]::before{inset:0;background:${SKY}}html[${COVERED}]::after{left:calc(50% - 6px);top:calc(50% - 6px);${STAR}}@keyframes star-cover-lift{to{visibility:hidden}}`;

const middle = (): Point => ({ x: document.documentElement.clientWidth / 2, y: window.innerHeight / 2 });
const at = ({ x, y }: Point) => `translate(${x - 6}px, ${y - 6}px)`;

function makeStage() {
  const stage = document.createElement("div");
  stage.setAttribute("aria-hidden", "true");
  stage.dataset.starStage = "";
  stage.style.cssText = "position:fixed;inset:0;z-index:2147483000;overflow:hidden";
  const sky = document.createElement("div");
  sky.style.cssText = `position:absolute;inset:0;background:${SKY}`;
  const star = document.createElement("div");
  star.style.cssText = `position:absolute;left:0;top:0;${STAR}`;
  stage.append(sky, star);
  document.body.append(stage);
  return { stage, sky, star };
}

// Flies the star at a point to the middle of a darkening screen, then opens the url.
export function departByStar(from: Point, url: string) {
  if (document.querySelector("[data-star-stage]")) return;
  const { stage, sky, star } = makeStage();
  // Coming back with the browser's Back button can restore this page as it was left.
  window.addEventListener("pageshow", (event) => event.persisted && stage.remove(), { once: true });
  sky.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 600, easing: "ease-in", fill: "both" });
  star
    .animate([{ transform: at(from) }, { transform: at(middle()) }], { duration: 800, easing: EASE, fill: "both" })
    .finished.then(() => window.location.assign(url));
}

// On a page opened by a star: flies it from the middle of the sky to its
// place, measured just before it leaves. If a logo is given it first forms
// around the star, large, and then settles into its own place with it.
export async function arriveByStar(place: () => Point | null, logo?: HTMLElement) {
  const root = document.documentElement;
  if (!root.hasAttribute(COVERED)) return;
  const { stage, sky, star } = makeStage();
  root.removeAttribute(COVERED);

  const start = middle();
  star.style.transform = at(start);
  const options: KeyframeAnimationOptions = { duration: 950, easing: EASE, fill: "both" };
  try {
    if (logo) {
      logo.style.visibility = "hidden";
      const copy = logo.cloneNode() as HTMLElement;
      const target = place();
      const rect = logo.getBoundingClientRect();
      if (target) {
        const scale = Math.min(window.innerWidth * 0.8, window.innerHeight * 0.6, 420) / rect.width;
        // The logo laid over its own place, moved so that its star is at the start.
        const moved = (box: DOMRect, point: Point) => `translate(${start.x - scale * (point.x - box.left)}px, ${start.y - scale * (point.y - box.top)}px) scale(${scale})`;
        copy.style.cssText = `position:absolute;left:0;top:0;margin:0;max-width:none;width:${rect.width}px;height:${rect.height}px;transform-origin:0 0;transform:${moved(rect, target)}`;
        stage.insertBefore(copy, star);
        await copy.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 700, delay: 150, easing: "ease-out", fill: "both" }).finished;
        const box = logo.getBoundingClientRect();
        copy.animate([{ transform: moved(rect, target) }, { transform: `translate(${box.left}px, ${box.top}px) scale(1)` }], options);
      }
    } else {
      await new Promise((resolve) => setTimeout(resolve, 250));
    }
    const end = place() ?? start;
    sky.animate([{ opacity: 1 }, { opacity: 0 }], options);
    await star.animate([{ transform: at(start) }, { transform: at(end) }], options).finished;
  } finally {
    if (logo) logo.style.visibility = "";
    stage.remove();
    // Tidied up last: Next.js puts the address back while the page starts.
    const url = new URL(window.location.href);
    url.searchParams.delete("from");
    window.history.replaceState(window.history.state, "", url);
  }
}
