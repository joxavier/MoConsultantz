"use client";
import React, { useEffect, useRef } from "react";

// A live night sky for articles marked "nightSky" in articles.json (the 2027
// Outlook): the cover's sky fades into a starfield that fills the page, and
// the constellation from the Mo logo shines over the Mo in the cover's sky.
//
// - NightSky: the starfield, drawn on a canvas that stays behind the page as
//   it scrolls. Three layers of stars move at different speeds with the
//   scroll (nearer stars faster), stretch into short streaks on a fast
//   scroll, follow the pointer slightly, twinkle, and now and then a
//   shooting star crosses. With "reduce motion" on, the stars hold still.
// - SkyPage: the page background (starting from the cover's own sky colour)
//   with the starfield behind everything inside it.
// - SkyCover: the cover image with its edges faded into the sky, and the
//   logo's constellation on top.

type Star = { x: number; y: number; r: number; alpha: number; speed: number; phase: number; layer: number; color: string };
type Shooting = { x: number; y: number; vx: number; vy: number; life: number; age: number };

// depth: how far a star moves per pixel scrolled; perPx: one star per this many square pixels.
const LAYERS = [
  { depth: 0.05, radius: [0.35, 0.8], alpha: 0.5, perPx: 2400 },
  { depth: 0.16, radius: [0.6, 1.2], alpha: 0.75, perPx: 7000 },
  { depth: 0.36, radius: [1.0, 1.8], alpha: 0.95, perPx: 22000 },
] as const;
// Mostly white, some blue, a few warm, and a touch of Mo's purple and cyan.
const COLORS = ["255,255,255", "255,255,255", "255,255,255", "214,228,255", "190,214,255", "255,236,210", "214,192,255", "176,240,255"];

export function NightSky() {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    let width = 0;
    let height = 0;
    let stars: Star[] = [];
    let shooting: Shooting | null = null;
    let nextShooting = performance.now() + 4000 + Math.random() * 6000;
    let lastScroll = window.scrollY;
    let velocity = 0;
    const pointer = { x: 0, y: 0, tx: 0, ty: 0 };
    let frame = 0;

    const makeStars = () => {
      stars = [];
      LAYERS.forEach((layer, index) => {
        const count = Math.round((width * height) / layer.perPx);
        for (let i = 0; i < count; i++) {
          stars.push({
            x: Math.random() * width,
            y: Math.random() * height,
            r: layer.radius[0] + Math.random() * (layer.radius[1] - layer.radius[0]),
            alpha: layer.alpha * (0.55 + Math.random() * 0.45),
            speed: 0.6 + Math.random() * 1.8,
            phase: Math.random() * Math.PI * 2,
            layer: index,
            color: COLORS[Math.floor(Math.random() * COLORS.length)],
          });
        }
      });
    };

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const newWidth = Math.max(1, Math.round(rect.width));
      const newHeight = Math.max(1, Math.round(rect.height));
      // A phone's address bar showing or hiding only changes the height:
      // stretch the existing stars instead of scattering new ones.
      if (newWidth === width && stars.length) {
        const scale = newHeight / height;
        stars.forEach((star) => (star.y *= scale));
        height = newHeight;
      } else {
        width = newWidth;
        height = newHeight;
        makeStars();
      }
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      if (reduceMotion) draw(performance.now());
    };

    const wrap = (value: number, size: number) => ((value % size) + size) % size;

    const draw = (now: number) => {
      const scroll = reduceMotion ? 0 : window.scrollY;
      if (!reduceMotion) {
        velocity = velocity * 0.85 + (scroll - lastScroll) * 0.15;
        lastScroll = scroll;
        pointer.x += (pointer.tx - pointer.x) * 0.05;
        pointer.y += (pointer.ty - pointer.y) * 0.05;
      }
      ctx.clearRect(0, 0, width, height);
      const t = now / 1000;

      for (const star of stars) {
        const { depth } = LAYERS[star.layer];
        const x = wrap(star.x + pointer.x * depth * 60, width);
        const y = wrap(star.y - scroll * depth + pointer.y * depth * 40, height);
        const twinkle = reduceMotion ? 1 : 0.65 + 0.35 * Math.sin(t * star.speed + star.phase);
        const alpha = star.alpha * twinkle;
        const streak = Math.max(-36, Math.min(36, velocity * depth * 1.4));
        if (Math.abs(streak) > 1.2) {
          // Moving fast: a short trail behind the star.
          ctx.strokeStyle = `rgba(${star.color},${alpha})`;
          ctx.lineWidth = star.r * 1.4;
          ctx.lineCap = "round";
          ctx.beginPath();
          ctx.moveTo(x, y);
          ctx.lineTo(x, y + streak);
          ctx.stroke();
        } else {
          ctx.fillStyle = `rgba(${star.color},${alpha})`;
          ctx.beginPath();
          ctx.arc(x, y, star.r, 0, Math.PI * 2);
          ctx.fill();
          if (star.r > 1.3) {
            // The brightest stars get a soft halo.
            ctx.fillStyle = `rgba(${star.color},${alpha * 0.12})`;
            ctx.beginPath();
            ctx.arc(x, y, star.r * 3.2, 0, Math.PI * 2);
            ctx.fill();
          }
        }
      }

      if (reduceMotion) return;
      if (!shooting && now > nextShooting) {
        const fromLeft = Math.random() < 0.5;
        const speed = Math.max(width, 600) * 0.9;
        shooting = { x: (fromLeft ? 0.1 : 0.55) * width + Math.random() * width * 0.35, y: Math.random() * height * 0.35, vx: (fromLeft ? 1 : -1) * speed, vy: speed * 0.45, life: 0.9, age: 0 };
      }
      if (shooting) {
        shooting.age += 1 / 60;
        const progress = shooting.age / shooting.life;
        if (progress >= 1) {
          shooting = null;
          nextShooting = now + 7000 + Math.random() * 9000;
        } else {
          const headX = shooting.x + shooting.vx * shooting.age;
          const headY = shooting.y + shooting.vy * shooting.age;
          const tailX = headX - shooting.vx * 0.12;
          const tailY = headY - shooting.vy * 0.12;
          const fade = Math.sin(progress * Math.PI);
          const gradient = ctx.createLinearGradient(tailX, tailY, headX, headY);
          gradient.addColorStop(0, "rgba(255,255,255,0)");
          gradient.addColorStop(1, `rgba(255,255,255,${0.85 * fade})`);
          ctx.strokeStyle = gradient;
          ctx.lineWidth = 1.6;
          ctx.lineCap = "round";
          ctx.beginPath();
          ctx.moveTo(tailX, tailY);
          ctx.lineTo(headX, headY);
          ctx.stroke();
        }
      }
    };

    const loop = (now: number) => {
      draw(now);
      frame = requestAnimationFrame(loop);
    };

    const onPointer = (event: PointerEvent) => {
      if (event.pointerType !== "mouse") return;
      pointer.tx = event.clientX / window.innerWidth - 0.5;
      pointer.ty = event.clientY / window.innerHeight - 0.5;
    };
    const onVisibility = () => {
      cancelAnimationFrame(frame);
      if (!document.hidden && !reduceMotion) {
        lastScroll = window.scrollY;
        frame = requestAnimationFrame(loop);
      }
    };

    const observer = new ResizeObserver(resize);
    observer.observe(canvas);
    resize();
    if (!reduceMotion) {
      frame = requestAnimationFrame(loop);
      window.addEventListener("pointermove", onPointer, { passive: true });
      document.addEventListener("visibilitychange", onVisibility);
    }
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      window.removeEventListener("pointermove", onPointer);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, []);

  return <canvas ref={canvasRef} aria-hidden="true" className="block h-full w-full" />;
}

// The cover's sky at its top edge, deepening down the page.
const SKY_BACKGROUND = "linear-gradient(to bottom, #001f66 0px, #00194f 560px, #050c2b 1150px, #04071a 1900px, #03050f 100%)";

export function SkyPage({ children }: { children: React.ReactNode }) {
  return (
    <div className="relative isolate min-h-screen overflow-x-clip" style={{ background: SKY_BACKGROUND }}>
      {/* Sticky, so the sky stays put while the page scrolls but never leaves this page section (e.g. over the footer). */}
      <div aria-hidden="true" className="pointer-events-none sticky top-0 -z-10 -mb-[100vh] h-screen w-full">
        <NightSky />
      </div>
      {children}
    </div>
  );
}

// The constellation from the Mo logo (public/mo-dark.png), in the cover
// image's pixels (1774 × 887). Measured from the logo's stars and scaled
// (0.40, turned 2.5°) so the logo's M and o sit on the M and o in the cover's
// sky, as they do in the logo; the top stars carry on above the image into
// the live sky. [x, y, radius]
const STARS: Record<string, [number, number, number]> = {
  A: [1390.8, -41.3, 3.0],
  F: [1336.7, 5.5, 3.0],
  B: [1444.0, 28.6, 5.0],
  C: [1458.0, 80.2, 1.6],
  D: [1473.1, 88.1, 1.8],
  G: [1439.6, 105.9, 6.2],
  H: [1459.0, 112.5, 2.0],
  E: [1478.5, 116.9, 5.6],
  I: [1510.2, 144.7, 5.6],
  J: [1578.1, 196.8, 6.4],
};
// The logo's lines; B–C is dashed in the logo too.
const LINES: [string, string, boolean?][] = [
  ["A", "B"],
  ["B", "C", true],
  ["C", "D"],
  ["D", "E"],
  ["F", "G"],
  ["G", "H"],
  ["H", "E"],
  ["E", "I"],
  ["I", "J"],
];
// The order the stars light up in when the page opens.
const ORDER = ["F", "A", "B", "C", "D", "G", "H", "E", "I", "J"];

const COVER_CSS = `
.mo-sky-cover{-webkit-mask-image:linear-gradient(to bottom,transparent 0,#000 7%,#000 87%,transparent 100%);mask-image:linear-gradient(to bottom,transparent 0,#000 7%,#000 87%,transparent 100%)}
@media (min-width:1600px){.mo-sky-cover{-webkit-mask-image:linear-gradient(to bottom,transparent 0,#000 7%,#000 87%,transparent 100%),linear-gradient(to right,transparent 0,#000 6%,#000 94%,transparent 100%);-webkit-mask-composite:source-in;mask-image:linear-gradient(to bottom,transparent 0,#000 7%,#000 87%,transparent 100%),linear-gradient(to right,transparent 0,#000 6%,#000 94%,transparent 100%);mask-composite:intersect}}
.mo-constellation line{stroke-dasharray:1;stroke-dashoffset:0}
.mo-constellation line.mo-dashed{stroke-dasharray:.08 .06}
.mo-constellation circle{transform-box:fill-box;transform-origin:center}
@media (prefers-reduced-motion:no-preference){
.mo-constellation line:not(.mo-dashed){stroke-dashoffset:1;animation:mo-draw 1.1s ease-out forwards}
.mo-constellation line.mo-dashed{opacity:0;animation:mo-fade .8s ease-out forwards}
.mo-constellation circle{opacity:0;animation:mo-star-in .7s cubic-bezier(.2,.9,.3,1.4) forwards,mo-twinkle 3.6s ease-in-out infinite}
}
@keyframes mo-draw{to{stroke-dashoffset:0}}
@keyframes mo-fade{to{opacity:1}}
@keyframes mo-star-in{from{opacity:0;transform:scale(.2)}to{opacity:1;transform:scale(1)}}
@keyframes mo-twinkle{0%,100%{opacity:1}50%{opacity:.55}}
`;

function Constellation() {
  const delay = (name: string) => 0.4 + ORDER.indexOf(name) * 0.18;
  return (
    <svg viewBox="0 0 1774 887" aria-hidden="true" className="mo-constellation pointer-events-none absolute inset-0 h-full w-full overflow-visible">
      <defs>
        <filter id="mo-star-glow" x="-300%" y="-300%" width="700%" height="700%">
          <feGaussianBlur stdDeviation="4" result="blur" />
          <feMerge>
            <feMergeNode in="blur" />
            <feMergeNode in="blur" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
      </defs>
      {LINES.map(([from, to, dashed]) => {
        const [x1, y1] = STARS[from];
        const [x2, y2] = STARS[to];
        return (
          <line
            key={`${from}${to}`}
            x1={x1}
            y1={y1}
            x2={x2}
            y2={y2}
            pathLength={1}
            className={dashed ? "mo-dashed" : undefined}
            stroke="rgba(226,238,255,0.6)"
            strokeWidth={1.3}
            vectorEffect="non-scaling-stroke"
            style={{ animationDelay: `${delay(to) - 0.1}s` }}
          />
        );
      })}
      {Object.entries(STARS).map(([name, [x, y, r]]) => (
        <circle
          key={name}
          cx={x}
          cy={y}
          r={Math.max(2.6, r * 1.5)}
          fill="#ffffff"
          filter="url(#mo-star-glow)"
          style={{ animationDelay: `${delay(name)}s, ${delay(name) + 0.7 + (name.charCodeAt(0) % 5) * 0.45}s` }}
        />
      ))}
    </svg>
  );
}

export function SkyCover({ src, alt }: { src: string; alt: string }) {
  return (
    <div className="relative mx-auto w-full max-w-[1600px]">
      <style dangerouslySetInnerHTML={{ __html: COVER_CSS }} />
      <div className="relative w-full" style={{ aspectRatio: "1774 / 887" }}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={src} alt={alt} width={1774} height={887} className="mo-sky-cover absolute inset-0 h-full w-full" />
        <Constellation />
      </div>
    </div>
  );
}
