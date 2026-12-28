"use client";
import dynamic from "next/dynamic";
import { useEffect, useRef, useState } from "react";
import { altitudeOf, azimuthOf, equatorial, horizonTransform, viewTransform, type Vec } from "@/lib/sky";
import { exactPlace, findPlace, loadSky, usePlace, type Sky } from "./skyData";

// The real sky above the visitor, right now, behind the home page's dark
// sections: actual stars and constellations, turning as the night goes on.
// The map quietly faces the logo's constellation when it is up. Where the
// visitor is comes from skyData.ts.
//
// - StarMap: the canvas; fills its (positioned) parent.
// - StarMapStatus: the line saying whose sky it is, with the location button and
//   the way into the full-screen sky tracker (SkyTracker.tsx).

const SkyTracker = dynamic(() => import("./SkyTracker"), { ssr: false });
// The constellation the Mo logo is drawn from. Never labelled on the map.
const LOGO_CONSTELLATION = equatorial(68, 18);

export function StarMap() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const current = usePlace();

  useEffect(findPlace, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx || !current) return;
    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    let sky: Sky | null = null;
    let width = 0;
    let height = 0;
    let frame = 0;
    let onScreen = false;
    let stopped = false;
    let turn = 0;
    const pointer = { x: 0, y: 0, tx: 0, ty: 0 };

    // Face the logo's constellation while it is well up; otherwise the side of the sky the
    // stars cross, south or (below the equator) north.
    const logo = horizonTransform(Date.now(), current.lat, current.lon)(LOGO_CONSTELLATION);
    const facing = altitudeOf(logo) > 15 ? azimuthOf(logo) : current.lat >= 0 ? 180 : 0;

    const draw = (now: number) => {
      ctx.clearRect(0, 0, width, height);
      if (!sky) return;
      if (!reduceMotion) {
        pointer.x += (pointer.tx - pointer.x) * 0.05;
        pointer.y += (pointer.ty - pointer.y) * 0.05;
        // Scrolling turns the view along the horizon.
        const top = canvas.getBoundingClientRect().top;
        turn += (-top * 0.03 - turn) * 0.12;
      }
      const toHorizon = horizonTransform(Date.now(), current.lat, current.lon);
      const toView = viewTransform(facing + turn + pointer.x * 5, 50 + pointer.y * -4);
      // The longer side of the canvas covers about 105 degrees of sky.
      const scale = Math.max(width, height) / 1.98;
      const project = (v: Vec) => {
        const horizon = toHorizon(v);
        const view = toView(horizon);
        // Fades out over the last few degrees above the horizon.
        return view && { x: width / 2 + view[0] * scale, y: height / 2 - view[1] * scale, up: Math.max(0, Math.min(1, horizon[2] / 0.12)) };
      };

      ctx.lineWidth = 1;
      for (const { id, name, rank, at, lines } of sky.constellations) {
        for (const line of lines) {
          const points = line.map(project);
          for (let i = 1; i < points.length; i++) {
            const [a, b] = [points[i - 1], points[i]];
            const up = a && b ? Math.min(a.up, b.up) : 0;
            if (!a || !b || !up) continue;
            ctx.strokeStyle = `rgba(150,190,240,${0.2 * up})`;
            ctx.beginPath();
            ctx.moveTo(a.x, a.y);
            ctx.lineTo(b.x, b.y);
            ctx.stroke();
          }
        }
        const label = rank === 1 && id !== "Tau" && width >= 1024 && project(at);
        if (label && label.up) {
          ctx.font = "500 10px Inter, ui-sans-serif, system-ui, sans-serif";
          ctx.textAlign = "center";
          ctx.fillStyle = `rgba(190,214,255,${0.32 * label.up})`;
          ctx.fillText(name.toUpperCase(), label.x, label.y);
        }
      }

      const t = now / 1000;
      for (const star of sky.stars) {
        const point = project(star.v);
        if (!point || !point.up || point.x < -4 || point.y < -4 || point.x > width + 4 || point.y > height + 4) continue;
        const alpha = star.alpha * point.up * (reduceMotion ? 1 : 0.8 + 0.2 * Math.sin(t * star.speed + star.phase));
        ctx.fillStyle = `rgba(${star.color},${alpha})`;
        ctx.beginPath();
        ctx.arc(point.x, point.y, star.r, 0, Math.PI * 2);
        ctx.fill();
        if (star.r > 1.8) {
          ctx.fillStyle = `rgba(${star.color},${alpha * 0.12})`;
          ctx.beginPath();
          ctx.arc(point.x, point.y, star.r * 3.2, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    };

    const loop = (now: number) => {
      draw(now);
      frame = requestAnimationFrame(loop);
    };
    // Runs only while the map is on screen; with "reduce motion" on, a still
    // map redrawn each minute.
    const update = () => {
      cancelAnimationFrame(frame);
      if (stopped || !onScreen || document.hidden) return;
      if (reduceMotion) draw(performance.now());
      else frame = requestAnimationFrame(loop);
    };
    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = canvas.clientWidth;
      height = canvas.clientHeight;
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      draw(performance.now());
    };
    const onPointer = (event: PointerEvent) => {
      if (event.pointerType !== "mouse") return;
      pointer.tx = event.clientX / window.innerWidth - 0.5;
      pointer.ty = event.clientY / window.innerHeight - 0.5;
    };

    const sizes = new ResizeObserver(resize);
    sizes.observe(canvas);
    const visibility = new IntersectionObserver(([entry]) => {
      onScreen = entry.isIntersecting;
      update();
    });
    visibility.observe(canvas);
    document.addEventListener("visibilitychange", update);
    if (!reduceMotion) window.addEventListener("pointermove", onPointer, { passive: true });
    const minute = reduceMotion ? window.setInterval(update, 60000) : 0;
    loadSky().then(
      (loaded) => {
        if (stopped) return;
        sky = loaded;
        update();
      },
      () => {}, // No star data: the section keeps its plain background.
    );
    return () => {
      stopped = true;
      cancelAnimationFrame(frame);
      window.clearInterval(minute);
      sizes.disconnect();
      visibility.disconnect();
      document.removeEventListener("visibilitychange", update);
      window.removeEventListener("pointermove", onPointer);
    };
  }, [current]);

  return <canvas ref={canvasRef} aria-hidden="true" className="absolute inset-0 block h-full w-full" />;
}

export function StarMapStatus() {
  const current = usePlace();
  const [now, setNow] = useState<number | null>(null);
  const [request, setRequest] = useState<"idle" | "asking" | "failed">("idle");
  const [tracking, setTracking] = useState(false);

  useEffect(() => {
    setNow(Date.now());
    const timer = window.setInterval(() => setNow(Date.now()), 30000);
    return () => window.clearInterval(timer);
  }, []);

  const locate = () => {
    setRequest("asking");
    exactPlace().then(
      () => setRequest("idle"),
      () => setRequest("failed"),
    );
  };

  // Its height is kept from the start so the page doesn't move when it fills in.
  return (
    <div className="mt-8 min-h-[4rem] text-sm leading-relaxed text-white/70">
      {current && now && (
        <>
          <p>
            <span aria-hidden="true" className="mr-2 inline-block h-1.5 w-1.5 rounded-full bg-purple-400 align-middle" />
            Live sky over {current.label}, {new Date(now).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })}
          </p>
          <div className="mt-1 flex flex-wrap gap-x-5 gap-y-1">
            <button type="button" onClick={() => setTracking(true)} className="font-semibold text-white underline underline-offset-4 hover:text-purple-200">
              Open the sky tracker
            </button>
            {!current.exact && (
              <button type="button" onClick={locate} disabled={request === "asking"} className="underline underline-offset-4 hover:text-white disabled:opacity-60">
                {request === "asking" ? "Finding you…" : "Use my exact location"}
              </button>
            )}
          </div>
          {request === "failed" && (
            <p role="status" className="mt-1">
              Your browser didn&apos;t share a location. Check its location permission and try again.
            </p>
          )}
        </>
      )}
      {tracking && <SkyTracker onClose={() => setTracking(false)} />}
    </div>
  );
}
