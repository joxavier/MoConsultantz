"use client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import * as Astronomy from "astronomy-engine";
import geomagnetism from "geomagnetism";
import { altitudeOf, azimuthOf, compass, equatorial, type Vec } from "@/lib/sky";
import { blendBasis, compassOffset, deviceBasis, dot, levelBasis, wrapAngle, type Basis } from "@/lib/deviceSky";
import { usePathname, useRouter } from "next/navigation";
import { LOGO_LINES, LOGO_STARS } from "../components/moConstellation";
import { REAL_STARS, STAR_PROJECTS, type StarProject } from "@/lib/moStars";
import { departByStar, reducedMotion } from "@/lib/starHandoff";
import { makeSeeThrough } from "@/lib/seeThrough";
import { countSky } from "@/lib/skyEvents";
import { goToProject, projectId } from "@/lib/goToProject";
import { exactPlace, findPlace, loadSky, usePlace, type Sky } from "./skyData";
import { SkyPhotoCard, takeSkyPhoto } from "./SkyPhoto";

// The sky tracker. On a phone, point it at the sky: the motion
// sensors and compass say where the camera points, and the stars,
// constellations, planets, Sun and Moon are drawn over the live camera
// picture. Elsewhere, or if the visitor prefers, drag to look around.
//
// Time travel: the sky can be moved to any date and time, or run forward at an
// hour a second. Everything is worked out for "the sky's time", which is the
// real time plus a shift.
//
// The site over the sky: once running, the sky and camera sit behind the page,
// which turns see-through and still scrolls and works, from page to page
// (SkyLayer.tsx, seeThrough.ts). "Sky only" brings the sky in front.
//
// The Mo constellation: its ten stars are the ecosystem's projects (moStars.ts).
// They glow at the real stars' places. "Mo" brings them, larger, in front of
// the visitor, where they stay put as the phone moves.
//
// The camera picture is only shown on screen: it is never recorded or sent.
//
// Lining up: phones measure from magnetic north, so the heading is corrected
// to true north for the place (World Magnetic Model). Phone compasses are
// still often 5 to 15 degrees out, so dragging sideways turns the map to
// match. Web pages can't read a camera's field of view, so a typical phone's
// is assumed.

type Kind = "Project" | "Star" | "Constellation" | "Planet" | "Sun" | "Moon";
type Item = { id: string; name: string; kind: Kind; v: Vec; magnitude?: number; note?: string; color?: string; project?: StarProject };
type Compass = "waiting" | "ok" | "none";

const PLANETS: [Astronomy.Body, string][] = [
  [Astronomy.Body.Mercury, "#c9c2b8"],
  [Astronomy.Body.Venus, "#fff3d6"],
  [Astronomy.Body.Mars, "#ff9a6b"],
  [Astronomy.Body.Jupiter, "#ffe3bd"],
  [Astronomy.Body.Saturn, "#f3dca2"],
  [Astronomy.Body.Uranus, "#b8ecf2"],
  [Astronomy.Body.Neptune, "#9db8ff"],
];
const CAMERA_FIELD = 66; // degrees along the picture's longer side
const MAP_FIELD = 90;
const RAD = Math.PI / 180;
const PLAY_SPEED = 3600; // sky seconds per second
const FIRST_DAY = "1900-01-01";
const LAST_DAY = "2100-12-31";
const FIRST_TIME = new Date(1900, 0, 1).getTime();
const LAST_TIME = new Date(2100, 11, 31, 23, 59).getTime();

// A date input's value for a time, in the device's time zone.
const dayValue = (time: number) => {
  const date = new Date(time);
  return [date.getFullYear(), date.getMonth() + 1, date.getDate()].map((part) => String(part).padStart(2, "0")).join("-");
};

const moonName = (phase: number) =>
  ["New moon", "Waxing crescent", "First quarter", "Waxing gibbous", "Full moon", "Waning gibbous", "Last quarter", "Waning crescent"][Math.round(phase / 45) % 8];

// The Sun, Moon and planets, as directions among the stars (J2000).
function solarSystem(time: Date, observer: Astronomy.Observer): Item[] {
  const direction = (body: Astronomy.Body): Vec => {
    const { vec } = Astronomy.Equator(body, time, observer, false, true);
    const length = Math.hypot(vec.x, vec.y, vec.z);
    return [vec.x / length, vec.y / length, vec.z / length];
  };
  const moon = Astronomy.Illumination(Astronomy.Body.Moon, time);
  return [
    { id: "Sun", name: "Sun", kind: "Sun", v: direction(Astronomy.Body.Sun), note: "Never look straight at the Sun, and don't point the camera at it for long.", color: "#ffd978" },
    { id: "Moon", name: "Moon", kind: "Moon", v: direction(Astronomy.Body.Moon), magnitude: moon.mag, note: `${moonName(Astronomy.MoonPhase(time))}, ${Math.round(moon.phase_fraction * 100)}% lit`, color: "#f4f4f0" },
    ...PLANETS.map(([body, color]): Item => ({ id: body, name: body, kind: "Planet", v: direction(body), magnitude: Astronomy.Illumination(body, time).mag, color })),
  ];
}

// J2000 directions to [east, north, up].
function toHorizonAt(time: Date, observer: Astronomy.Observer): (v: Vec) => Vec {
  const { rot } = Astronomy.Rotation_EQJ_HOR(time, observer); // to north, west, up
  const row = (v: Vec, i: number) => rot[0][i] * v[0] + rot[1][i] * v[1] + rot[2][i] * v[2];
  return (v) => [-row(v, 1), row(v, 0), row(v, 2)];
}

// The site laid over the sky: while <html> has data-sky-behind, the home page
// turns into see-through dark panels (other pages: see seeThrough.ts), with clear sky between them. The camera
// picture is dimmed in the drawing, so the white text stays readable by day.
const PROJECTS = STAR_PROJECTS.map((project): Item => ({ id: `project-${project.star}`, name: project.name, kind: "Project", v: equatorial(...REAL_STARS[project.star]), note: project.about, project }));
const MO_STARS = REAL_STARS.map((at) => equatorial(...at));
// Everything of the logo's constellation, around its middle, about 1 across.
const MO_SHAPE = LOGO_STARS.map(([x, y]) => [(x - 364) / 622, (328 - y) / 622]);

const GLASS = "rgba(6,6,12,var(--sky-panel,.38))";
const OVERLAY_CSS = `
html[data-sky-behind],html[data-sky-behind] body{background:transparent!important}
html[data-sky-behind] .home{--h-ink:#fff;--h-muted:rgba(255,255,255,.88);--h-line:rgba(255,255,255,.22);--h-soft:${GLASS};--h-accent:#d9c2ff;background:transparent!important;text-shadow:0 1px 3px rgba(0,0,0,.6)}
html[data-sky-behind] .home>section{width:calc(100% - 24px);margin:0 auto 26vh;background:${GLASS}!important;border:1px solid rgba(255,255,255,.2);border-radius:28px}
html[data-sky-behind] .home>section>div[aria-hidden]{opacity:0}
html[data-sky-behind] .home section .bg-white,html[data-sky-behind] .home .to-purple-50{background:${GLASS}!important}
html[data-sky-behind] .home .border-purple-200{border-color:rgba(255,255,255,.22)}
html[data-sky-behind] .home section .bg-mo-gradient>.bg-white{background:#0b0b14!important}
html[data-sky-behind] .home section [class*="hover:bg-"]:hover{background-color:rgba(60,60,75,.5)!important}
html[data-sky-behind] .home section a.bg-white{border:1px solid rgba(255,255,255,.5)}
html[data-sky-behind] [data-sky-glass]{background:rgba(6,6,12,calc(var(--sky-panel,.38) + .06))!important;border-color:rgba(255,255,255,.2)!important}
html[data-sky-behind] [data-sky-glass] [data-sky-glass]{background:rgba(6,6,12,calc(var(--sky-panel,.38)*.66))!important}
html[data-sky-behind] [data-sky-ink]{color:#fff!important}
html[data-sky-behind] .home>*,html[data-sky-behind] body>:not(.home,[data-sky-ui],[data-star-stage]){opacity:var(--sky-site,1)}
html[data-sky-behind] body>header{background-color:rgba(0,0,0,.35)!important}
html[data-sky-behind] body>footer,html[data-sky-behind] nav[aria-label="Breadcrumb"]{background:rgba(6,6,12,.6)!important}
html[data-sky-behind] footer.fixed,html[data-sky-behind] footer.fixed>div{background:rgba(6,6,12,.45)!important;border-color:rgba(255,255,255,.2)}
html[data-sky-behind] footer.fixed>div>div>a,html[data-sky-behind] footer.fixed>div>div>button{color:#fff!important}
`;

// The slider between the site (0) and the sky (100). In the middle, both are
// easy to see. Towards the site its panels turn solid; towards the sky they
// clear, the camera brightens and the site itself fades.
const MIX_KEY = "mo-sky-mix";
const between = (from: number, to: number, part: number) => from + (to - from) * Math.max(0, Math.min(1, part));
const panelShade = (mix: number) => (mix < 50 ? between(0.92, 0.38, mix / 50) : between(0.38, 0, (mix - 50) / 50));
const siteOpacity = (mix: number) => between(1, 0.12, (mix - 50) / 50);
const cameraShade = (mix: number, middle: number) => (mix < 50 ? between(0.8, middle, mix / 50) : between(middle, 0.05, (mix - 50) / 50));

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

export default function SkyTracker({ onClose }: { onClose: () => void }) {
  const place = usePlace();
  const rootRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const openRef = useRef(true);

  const [stage, setStage] = useState<"intro" | "starting" | "running">("intro");
  const [overSite, setOverSite] = useState(true); // the site stays on screen, over the sky
  const [sensors, setSensors] = useState(false);
  const [compassState, setCompassState] = useState<Compass>("waiting");
  const [camera, setCamera] = useState(false);
  const [message, setMessage] = useState("");
  const [finding, setFinding] = useState(false);
  const [query, setQuery] = useState("");
  const [targetId, setTargetId] = useState<string | null>(null);
  const [sky, setSky] = useState<Sky | null>(null);
  const [realTime, setRealTime] = useState(() => Date.now());
  const [shift, setShift] = useState(0); // milliseconds from now to the sky's time
  const [playing, setPlaying] = useState(false);
  const [timing, setTiming] = useState(false); // the time controls are open
  const [pinned, setPinned] = useState(false); // the Mo constellation is in front of the visitor
  const [mix, setMix] = useState(() => {
    try {
      const saved = parseInt(window.localStorage.getItem(MIX_KEY) ?? "", 10);
      return saved >= 0 && saved <= 100 ? saved : 50;
    } catch {
      return 50; // Storage is blocked.
    }
  });
  const [photo, setPhoto] = useState<File | null>(null);
  const path = usePathname();
  const router = useRouter();
  const clock = realTime + shift;
  const overlay = overSite && stage === "running";

  const observer = useMemo(() => (place ? new Astronomy.Observer(place.lat, place.lon, 0) : null), [place]);
  // Everything that can be found and tapped; the Sun, Moon and planets move,
  // so the list is remade as the clock ticks.
  const minute = Math.floor(clock / 60000);
  const items = useMemo<Item[]>(() => {
    if (!sky || !observer) return [];
    return [
      ...PROJECTS,
      ...solarSystem(new Date(minute * 60000), observer),
      ...sky.stars.flatMap((star): Item[] => (star.name ? [{ id: `star-${star.name}`, name: star.name, kind: "Star", v: star.v, magnitude: star.magnitude }] : [])),
      ...sky.constellations.map((entry): Item => ({ id: `constellation-${entry.id}`, name: entry.name, kind: "Constellation", v: entry.at })),
    ];
  }, [sky, observer, minute]);
  const target = items.find((item) => item.id === targetId) ?? null;

  // Read by the drawing loop and the sensor and touch handlers.
  const live = useRef({
    items, target, sensors, camera, overlay, home: true, mix,
    azimuth: 180, altitude: 35, zoom: 1, // looking around by hand
    aim: null as Item | null, // where "find" is taking the view
    alpha: null as number | null, beta: 0, gamma: 0, // the latest sensor reading
    calibrated: false, // an iPhone's offset has been measured
    fromNorth: false, // the sensor's alpha already counts from north
    shift: 0,
    offset: 0, nudge: 0, declination: 0,
    basis: null as Basis | null,
    toHorizon: null as ((v: Vec) => Vec) | null,
    pin: null as Vec[] | null, // the Mo stars in front of the visitor: [east, north, up]
    pinNow: false,
    focal: 0,
    points: [] as { id: string; x: number; y: number; reach: number }[],
  }).current;
  live.items = items;
  live.target = target;
  live.sensors = sensors;
  live.camera = camera;
  live.overlay = overlay;
  live.mix = mix;
  live.home = path === "/";

  useEffect(() => {
    openRef.current = true;
    findPlace();
    const previous = document.activeElement as HTMLElement | null;
    rootRef.current?.focus({ preventScroll: true });
    loadSky().then((loaded) => openRef.current && setSky(loaded), () => openRef.current && setMessage("The star map didn't load. Close the tracker and try again."));
    const timer = window.setInterval(() => setRealTime(Date.now()), 1000);
    return () => {
      openRef.current = false;
      window.clearInterval(timer);
      streamRef.current?.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
      previous?.focus?.({ preventScroll: true });
    };
  }, []);

  // Makes the page see-through, keeping the visitor's place in it.
  const running = stage === "running";
  useEffect(() => {
    if (!running) return;
    const root = document.documentElement;
    const change = (on: boolean) => {
      const reading = Array.from(document.querySelectorAll<HTMLElement>(".home > section")).find((section) => section.getBoundingClientRect().bottom > window.innerHeight / 3);
      const before = reading?.getBoundingClientRect().top ?? 0;
      root.toggleAttribute("data-sky-behind", on);
      if (reading) window.scrollBy({ top: reading.getBoundingClientRect().top - before, behavior: "instant" });
    };
    change(true);
    return () => change(false);
  }, [running]);

  // Every page but the home page is worked out from how it looks.
  useEffect(() => {
    if (running && path !== "/") return makeSeeThrough();
  }, [running, path]);

  useEffect(() => {
    const { style } = document.documentElement;
    style.setProperty("--sky-panel", panelShade(mix).toFixed(3));
    style.setProperty("--sky-site", siteOpacity(mix).toFixed(3));
    try {
      window.localStorage.setItem(MIX_KEY, String(mix));
    } catch {
      // Not remembered, then.
    }
    return () => {
      style.removeProperty("--sky-panel");
      style.removeProperty("--sky-site");
    };
  }, [mix]);

  // With the sky on its own, the page is held still behind it.
  useEffect(() => {
    if (overlay) return;
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = overflow;
    };
  }, [overlay]);

  useEffect(() => {
    if (!place) return;
    try {
      live.declination = geomagnetism.model(new Date(), { allowOutOfBoundsModel: true }).point([place.lat, place.lon]).decl;
    } catch {
      live.declination = 0;
    }
  }, [place, live]);

  const travelTo = useCallback(
    (time: number) => {
      const now = Date.now();
      live.shift = Math.max(FIRST_TIME, Math.min(LAST_TIME, time)) - now;
      setRealTime(now);
      setShift(live.shift);
    },
    [live],
  );
  const backToNow = () => {
    setPlaying(false);
    live.shift = 0;
    setShift(0);
    setRealTime(Date.now());
  };

  // Running forward: the drawing follows live.shift on every frame, the rest
  // of the page a few times a second.
  useEffect(() => {
    if (!playing) return;
    let frame = 0;
    let last = performance.now();
    let shown = last;
    const step = (now: number) => {
      // A long gap (the tab was in the background) counts as a short one.
      live.shift += Math.min(now - last, 100) * (PLAY_SPEED - 1);
      last = now;
      if (Date.now() + live.shift >= LAST_TIME) {
        travelTo(LAST_TIME);
        return setPlaying(false);
      }
      if (now - shown > 200) {
        shown = now;
        setRealTime(Date.now());
        setShift(live.shift);
      }
      frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
    return () => {
      cancelAnimationFrame(frame);
      setShift(live.shift);
    };
  }, [playing, live, travelTo]);

  const stopCamera = useCallback(() => {
    streamRef.current?.getTracks().forEach((track) => track.stop());
    streamRef.current = null;
    if (videoRef.current) videoRef.current.srcObject = null;
    setCamera(false);
  }, []);

  const startCamera = useCallback(async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: { ideal: "environment" }, width: { ideal: 1920 }, height: { ideal: 1080 } } });
      const video = videoRef.current;
      if (!openRef.current || !video) return stream.getTracks().forEach((track) => track.stop());
      streamRef.current?.getTracks().forEach((track) => track.stop());
      streamRef.current = stream;
      // The phone took the camera away, e.g. for a call.
      stream.getVideoTracks()[0]?.addEventListener("ended", stopCamera);
      video.srcObject = stream;
      await video.play().catch(() => {});
      live.zoom = 1;
      setCamera(true);
    } catch {
      if (openRef.current) setMessage("The camera isn't available, so the sky is shown without it. Check the browser's camera permission to turn it on.");
    }
  }, [live, stopCamera]);

  // Sensor readings.
  const onOrientation = useCallback(
    (event: DeviceOrientationEvent) => {
      if (event.alpha === null || event.beta === null || event.gamma === null) return;
      const fromNorth = event.type === "deviceorientationabsolute" || event.absolute;
      // Android sends both kinds: keep to the one with the compass in it.
      if (live.fromNorth && !fromNorth) return;
      const first = live.alpha === null;
      live.alpha = event.alpha;
      live.beta = event.beta;
      live.gamma = event.gamma;
      if (fromNorth) {
        if (!live.fromNorth) {
          live.fromNorth = true;
          live.offset = 0;
          setCompassState("ok");
        }
      } else {
        const { webkitCompassHeading: heading, webkitCompassAccuracy: accuracy } = event as DeviceOrientationEvent & { webkitCompassHeading?: number; webkitCompassAccuracy?: number };
        if (typeof heading === "number" && !(typeof accuracy === "number" && accuracy < 0)) {
          const offset = compassOffset(heading, event.alpha, event.beta, event.gamma);
          if (offset !== null) {
            // Straight to the first reading, then gently, to ride out jitter.
            live.offset = live.calibrated ? live.offset + wrapAngle(offset - live.offset) * 0.05 : offset;
            live.calibrated = true;
            setCompassState("ok");
          }
        }
      }
      if (first) setSensors(true);
    },
    [live],
  );
  useEffect(
    () => () => {
      window.removeEventListener("deviceorientationabsolute", onOrientation as EventListener);
      window.removeEventListener("deviceorientation", onOrientation);
    },
    [onOrientation],
  );

  const start = async () => {
    setStage("starting");
    countSky("sky_start");
    setMessage("");
    // iPhones only show the motion prompt if it is asked for straight from the tap.
    const motion = typeof DeviceOrientationEvent === "undefined" ? undefined : (DeviceOrientationEvent as unknown as { requestPermission?: () => Promise<string> });
    const allowed = motion?.requestPermission ? await motion.requestPermission().catch(() => "denied") : "granted";
    if (!openRef.current) return;
    if (allowed === "granted") {
      window.addEventListener("deviceorientationabsolute", onOrientation as EventListener);
      window.addEventListener("deviceorientation", onOrientation);
      for (let i = 0; i < 15 && live.alpha === null; i++) await wait(100);
      if (!openRef.current) return;
    }
    if (live.alpha !== null) {
      await startCamera();
      if (!openRef.current) return;
      // A phone with motion sensors but no compass never says where north is.
      window.setTimeout(() => {
        if (openRef.current && !live.fromNorth) setCompassState((state) => (state === "waiting" && !("webkitCompassHeading" in DeviceOrientationEvent.prototype) ? "none" : state));
      }, 2500);
    } else {
      const phone = window.matchMedia("(pointer: coarse)").matches;
      setMessage(allowed !== "granted" && phone ? "Motion access is off, so drag to look around. To follow your phone, allow motion for this site in your browser's settings." : "No motion sensors here, so drag to look around.");
    }
    setStage("running");
    exactPlace().catch(() => {}); // Otherwise the approximate place is close enough.
  };

  const lookAt = useCallback(
    (item: Item) => {
      setTargetId(item.id);
      if (item.project) countSky("sky_project", item.name);
      setFinding(false);
      setQuery("");
      if (!live.sensors) live.aim = item;
    },
    [live],
  );

  // Drawing.
  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx || !observer || !sky || stage !== "running") return;
    let frame = 0;
    let width = 0;
    let height = 0;
    let turnedAt = NaN;
    // The panels lag a little behind the view, so they seem to float in it.
    const drift = { azimuth: NaN, altitude: 0, moved: false, still: reducedMotion() };
    const panels = () => Array.from(document.querySelectorAll<HTMLElement>(".home > section"));

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = canvas.clientWidth;
      height = canvas.clientHeight;
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    const sizes = new ResizeObserver(resize);
    sizes.observe(canvas);
    resize();

    const draw = () => {
      frame = requestAnimationFrame(draw);
      const skyTime = Date.now() + live.shift;
      if (!live.toHorizon || !(Math.abs(skyTime - turnedAt) < 1000)) {
        live.toHorizon = toHorizonAt(new Date(skyTime), observer);
        turnedAt = skyTime;
      }
      const toHorizon = live.toHorizon;

      const placeOf = (item: Item) => (item.project && live.pin ? live.pin[item.project.star] : toHorizon(item.v));

      // Where the view points.
      let goal: Basis;
      if (live.sensors && live.alpha !== null) {
        const angle = window.screen.orientation?.angle ?? (window as { orientation?: number }).orientation ?? 0;
        goal = deviceBasis(live.alpha + live.offset - live.declination - live.nudge, live.beta, live.gamma, angle);
      } else {
        if (live.aim) {
          const to = placeOf(live.aim);
          const turn = wrapAngle(azimuthOf(to) - live.azimuth);
          const rise = altitudeOf(to) - live.altitude;
          live.azimuth += turn * 0.12;
          live.altitude += rise * 0.12;
          if (Math.abs(turn) + Math.abs(rise) < 0.2) live.aim = null;
        }
        goal = levelBasis(live.azimuth, live.altitude);
      }
      const basis = (live.basis = live.basis && live.sensors ? blendBasis(live.basis, goal, 0.3) : goal);

      // Pixels per radian in the middle of the view.
      const video = videoRef.current;
      const overCamera = live.camera && !!video?.videoWidth;
      let focal: number;
      if (overCamera && video) {
        const cover = Math.max(width / video.videoWidth, height / video.videoHeight);
        focal = ((Math.max(video.videoWidth, video.videoHeight) * cover) / 2 / Math.tan((CAMERA_FIELD / 2) * RAD)) * live.zoom;
        video.style.transform = `scale(${live.zoom})`;
      } else {
        focal = (Math.max(width, height) / 4 / Math.tan((MAP_FIELD / 4) * RAD)) * live.zoom;
      }
      live.focal = focal;

      if (!drift.still) {
        const [azimuth, altitude] = [azimuthOf(basis.forward), altitudeOf(basis.forward)];
        if (Number.isNaN(drift.azimuth)) Object.assign(drift, { azimuth, altitude });
        drift.azimuth += wrapAngle(azimuth - drift.azimuth) * 0.06;
        drift.altitude += (altitude - drift.altitude) * 0.06;
        const limit = (degrees: number) => 10 * Math.tanh(degrees / 8);
        const [x, y] = [-limit(wrapAngle(azimuth - drift.azimuth)), limit(altitude - drift.altitude)];
        const moving = live.overlay && Math.abs(x) + Math.abs(y) > 0.4;
        if (moving || drift.moved) for (const panel of panels()) panel.style.translate = moving ? `${x.toFixed(1)}px ${y.toFixed(1)}px` : "";
        drift.moved = moving;
      }

      if (live.pinNow) {
        // Held upright where the visitor is looking, across most of the screen.
        live.pinNow = false;
        const flat = levelBasis(azimuthOf(basis.forward), Math.max(-60, Math.min(60, altitudeOf(basis.forward))));
        const across = Math.min(1.1, (Math.min(width, height * 0.7) * 0.72) / focal);
        live.pin = MO_SHAPE.map(([x, y]) => {
          const v = [0, 1, 2].map((i) => flat.forward[i] + flat.right[i] * x * across + flat.up[i] * y * across);
          const length = Math.hypot(...v);
          return v.map((value) => value / length) as Vec;
        });
      }
      live.points = [];
      // Over the camera, the flat perspective a lens gives; otherwise the
      // star chart projection, which stays natural over a wide view.
      const project = (h: Vec) => {
        const ahead = dot(h, basis.forward);
        if (ahead < (overCamera ? 0.15 : -0.3)) return null;
        const k = (overCamera ? 1 / ahead : 2 / (1 + ahead)) * focal;
        return { x: width / 2 + dot(h, basis.right) * k, y: height / 2 - dot(h, basis.up) * k, up: h[2] > 0 ? 1 : 0.3 };
      };
      const onScreen = (p: { x: number; y: number }, margin = 10) => p.x > -margin && p.y > -margin && p.x < width + margin && p.y < height + margin;
      const line = (a: ReturnType<typeof project>, b: ReturnType<typeof project>) => {
        if (!a || !b || (!onScreen(a, width) && !onScreen(b, width))) return;
        ctx.beginPath();
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(b.x, b.y);
        ctx.stroke();
      };
      const text = (value: string, x: number, y: number, color: string, size = 11, weight = 500) => {
        ctx.font = `${weight} ${size}px Inter, ui-sans-serif, system-ui, sans-serif`;
        ctx.fillStyle = color;
        ctx.fillText(value, x, y);
      };

      ctx.clearRect(0, 0, width, height);
      if (overCamera) {
        // Dims the picture a little so the drawing reads by day.
        // More so behind pages that have no panels of their own to sit on.
        ctx.fillStyle = `rgba(4,7,26,${live.overlay ? cameraShade(live.mix, live.home ? 0.48 : 0.62) : 0.28})`;
        ctx.fillRect(0, 0, width, height);
      }
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";

      // Horizon and compass points.
      ctx.lineWidth = 1;
      ctx.strokeStyle = "rgba(125,203,237,0.45)";
      const ground = (azimuth: number) => project([Math.sin(azimuth * RAD), Math.cos(azimuth * RAD), 0]);
      for (let a = 0; a < 360; a += 5) line(ground(a), ground(a + 5));
      ["N", "NE", "E", "SE", "S", "SW", "W", "NW"].forEach((name, index) => {
        const p = ground(index * 45);
        if (p && onScreen(p)) text(name, p.x, p.y - 12, "rgba(173,224,245,0.95)", index % 2 ? 11 : 15, 700);
      });

      for (const { id, name, at, lines } of sky.constellations) {
        const chosen = live.target?.id === `constellation-${id}`;
        ctx.lineWidth = chosen ? 2 : 1;
        for (const path of lines) {
          const points = path.map((v) => project(toHorizon(v)));
          for (let i = 1; i < points.length; i++) {
            ctx.strokeStyle = chosen ? "rgba(192,161,254,0.95)" : `rgba(150,190,240,${0.4 * Math.min(points[i]?.up ?? 0, points[i - 1]?.up ?? 0)})`;
            line(points[i - 1], points[i]);
          }
        }
        const p = project(toHorizon(at));
        if (p && onScreen(p)) {
          live.points.push({ id: `constellation-${id}`, x: p.x, y: p.y, reach: 26 });
          // The logo's constellation goes unlabelled unless it is asked for.
          if (id !== "Tau" || chosen) text(name.toUpperCase(), p.x, p.y, chosen ? "#dac9ff" : `rgba(190,214,255,${0.6 * p.up})`, 10);
        }
      }

      for (const star of sky.stars) {
        const p = project(toHorizon(star.v));
        if (!p || !onScreen(p)) continue;
        ctx.fillStyle = `rgba(${star.color},${star.alpha * p.up})`;
        ctx.beginPath();
        ctx.arc(p.x, p.y, star.r * 1.2, 0, Math.PI * 2);
        ctx.fill();
        if (star.name) {
          live.points.push({ id: `star-${star.name}`, x: p.x, y: p.y, reach: 20 });
          if (star.magnitude < 1.6 + (live.zoom - 1) * 1.5) text(star.name, p.x, p.y + 13, `rgba(255,255,255,${0.75 * p.up})`);
        }
      }

      for (const item of live.items) {
        if (item.project || item.kind === "Star" || item.kind === "Constellation") continue;
        const p = project(toHorizon(item.v));
        if (!p || !onScreen(p, 30)) continue;
        const r = item.kind === "Planet" ? 4.5 : Math.max(11, focal * 0.0046);
        ctx.globalAlpha = p.up;
        ctx.fillStyle = item.color ?? "#fff";
        ctx.beginPath();
        ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
        ctx.fill();
        text(item.name, p.x, p.y + r + 11, "#ffffff", 12, 600);
        ctx.globalAlpha = 1;
        live.points.push({ id: item.id, x: p.x, y: p.y, reach: r + 22 });
      }

      // The Mo constellation, with the projects on its stars. Over the site
      // they only glow, so their names don't run into the page's text.
      const mo = MO_STARS.map((v, index) => project(live.pin ? live.pin[index] : toHorizon(v)));
      ctx.lineWidth = 1.5;
      ctx.strokeStyle = "rgba(192,161,254,0.7)";
      for (const [from, to] of LOGO_LINES) line(mo[from], mo[to]);
      const taken: { x: number; y: number; w: number }[] = mo.flatMap((p) => (p ? [{ x: p.x, y: p.y, w: 8 }] : []));
      for (const item of PROJECTS) {
        const p = mo[item.project!.star];
        if (!p || !onScreen(p)) continue;
        const glow = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, 16);
        glow.addColorStop(0, "rgba(163,114,251,0.9)");
        glow.addColorStop(1, "rgba(135,67,247,0)");
        ctx.fillStyle = glow;
        ctx.fillRect(p.x - 16, p.y - 16, 32, 32);
        ctx.fillStyle = "#fff";
        ctx.beginPath();
        ctx.arc(p.x, p.y, 4, 0, Math.PI * 2);
        ctx.fill();
        live.points.push({ id: item.id, x: p.x, y: p.y, reach: 30 });
        if (live.overlay) continue;
        // Its name, in the nearest free spot, joined to it if that is far.
        ctx.font = "600 13px Inter, ui-sans-serif, system-ui, sans-serif";
        const w = ctx.measureText(item.name).width / 2 + 5;
        let spot: { x: number; y: number } | null = null;
        for (let ring = 0; ring < 7 && !spot; ring++) {
          for (const [sx, sy] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, 1], [1, -1], [-1, -1]]) {
            const x = p.x + sx * (w + 9 + ring * 9);
            const y = p.y + sy * (20 + ring * 13);
            if (x - w < 6 || x + w > width - 6) continue;
            if (taken.every((other) => Math.abs(other.x - x) > other.w + w || Math.abs(other.y - y) > 17)) {
              spot = { x, y };
              break;
            }
          }
        }
        if (!spot) continue;
        taken.push({ ...spot, w });
        if (Math.hypot(spot.x - p.x, spot.y - p.y) > w + 16) {
          ctx.lineWidth = 1;
          ctx.strokeStyle = "rgba(255,255,255,0.35)";
          ctx.beginPath();
          ctx.moveTo(p.x, p.y);
          ctx.lineTo(spot.x, spot.y);
          ctx.stroke();
        }
        ctx.fillStyle = "rgba(6,6,12,0.7)";
        ctx.beginPath();
        ctx.roundRect(spot.x - w, spot.y - 10, w * 2, 20, 10);
        ctx.fill();
        live.points.push({ id: item.id, x: spot.x, y: spot.y, reach: 26 });
        text(item.name, spot.x, spot.y, "#ffffff", 13, 600);
      }

      // What was picked: a ring around it, or an arrow the shortest way to it.
      if (live.target) {
        const h = placeOf(live.target);
        const p = project(h);
        ctx.strokeStyle = "#c0a1fe";
        ctx.lineWidth = 2;
        if (p && onScreen(p, -20)) {
          if (live.target.kind !== "Constellation") {
            ctx.beginPath();
            ctx.arc(p.x, p.y, live.target.kind === "Sun" || live.target.kind === "Moon" ? Math.max(20, focal * 0.0046 + 8) : 18, 0, Math.PI * 2);
            ctx.stroke();
          }
        } else {
          const direction = Math.atan2(-dot(h, basis.up), dot(h, basis.right));
          const reach = Math.min(width, height) * 0.32;
          const [x, y] = [width / 2 + Math.cos(direction) * reach, height / 2 + Math.sin(direction) * reach];
          ctx.save();
          ctx.translate(x, y);
          ctx.rotate(direction);
          ctx.fillStyle = "#c0a1fe";
          ctx.beginPath();
          ctx.moveTo(16, 0);
          ctx.lineTo(-8, -11);
          ctx.lineTo(-3, 0);
          ctx.lineTo(-8, 11);
          ctx.fill();
          ctx.restore();
          const away = Math.round(Math.acos(Math.max(-1, Math.min(1, dot(h, basis.forward)))) / RAD);
          text(`${live.target.name}, ${away}°`, x, y + 28, "#ffffff", 13, 600);
        }
      }
    };
    frame = requestAnimationFrame(draw);
    return () => {
      cancelAnimationFrame(frame);
      for (const panel of panels()) panel.style.translate = "";
      sizes.disconnect();
    };
  }, [observer, sky, stage, live]);

  // Touch and mouse: drag to turn, pinch or scroll to zoom, tap to identify.
  const pointers = useRef(new Map<number, { x: number; y: number }>()).current;
  const gesture = useRef({ moved: 0, spread: 0 }).current;
  const zoomBy = (factor: number) => {
    live.zoom = Math.max(live.camera ? 1 : 0.6, Math.min(6, live.zoom * factor));
  };
  const spread = () => {
    const [a, b] = Array.from(pointers.values());
    return a && b ? Math.hypot(a.x - b.x, a.y - b.y) : 0;
  };
  type Pointer = Pick<PointerEvent, "pointerId" | "clientX" | "clientY" | "type">;
  const onDown = (event: Pointer) => {
    if (!pointers.size) gesture.moved = 0;
    pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
    gesture.spread = spread();
    live.aim = null;
  };
  const onMove = (event: Pointer) => {
    const last = pointers.get(event.pointerId);
    if (!last) return;
    const [dx, dy] = [event.clientX - last.x, event.clientY - last.y];
    pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
    gesture.moved += Math.hypot(dx, dy);
    if (pointers.size > 1) {
      const now = spread();
      if (gesture.spread) zoomBy(now / gesture.spread);
      gesture.spread = now;
      return;
    }
    if (gesture.moved < 8) return; // Could still be a tap.
    // Scrolling the site mustn't knock a compass-aligned sky out of line.
    if (live.overlay && live.sensors) return;
    const perPixel = MAP_FIELD / Math.max(window.innerWidth, window.innerHeight) / live.zoom;
    if (live.sensors) live.nudge = wrapAngle(live.nudge - dx * perPixel);
    else {
      live.azimuth -= (dx * perPixel) / Math.max(0.25, Math.cos(live.altitude * RAD));
      live.altitude = Math.max(-89, Math.min(89, live.altitude + dy * perPixel));
    }
  };
  const onUp = (event: Pointer) => {
    if (!pointers.delete(event.pointerId)) return;
    gesture.spread = spread();
    if (event.type !== "pointerup" || pointers.size || gesture.moved >= 8) return;
    const [x, y] = [event.clientX, event.clientY]; // The sky fills the window.
    let best: string | null = null;
    let score = 1;
    for (const point of live.points) {
      const distance = Math.hypot(point.x - x, point.y - y) / point.reach;
      if (distance < score) [best, score] = [point.id, distance];
    }
    setTargetId(best);
    const picked = PROJECTS.find((item) => item.id === best);
    if (!picked) return;
    countSky("sky_project", picked.name);
    showOnSite(picked.name);
  };

  // Brings the site forward and scrolls to a project in the ecosystem section.
  const showOnSite = async (name: string) => {
    setOverSite(true);
    setTargetId(null); // Its card would cover the project's place on the page.
    setMix((now) => Math.min(now, 50)); // Faded out, there would be nothing to see.
    await wait(60); // The page can scroll again once the sky is behind it.
    if (!openRef.current || goToProject(name)) return;
    // On another page: go home first. Subdomains have a home page of their own.
    if (/\.modevz\.(ca|com)$/.test(window.location.hostname)) return window.location.assign(`https://modevz.ca/#${projectId(name)}`);
    router.push("/");
    for (let i = 0; i < 80 && openRef.current; i++) {
      await wait(100);
      if (!document.getElementById(projectId(name))) continue;
      await wait(350); // Let the page settle at its top.
      goToProject(name);
      return;
    }
  };
  // Over the site, the page is on top: taps and sideways drags that aren't on
  // something of the site's own reach the sky; up and down still scrolls.
  const handlers = useRef({ onDown, onMove, onUp });
  handlers.current = { onDown, onMove, onUp };
  useEffect(() => {
    if (!overlay) return;
    const down = (event: PointerEvent) => {
      const at = event.target as Element | null;
      if (event.button || !at?.closest || at.closest("a, button, input, select, textarea, label, summary, [role=button], [data-sky-controls]")) return;
      handlers.current.onDown(event);
    };
    const move = (event: PointerEvent) => handlers.current.onMove(event);
    const up = (event: PointerEvent) => handlers.current.onUp(event);
    const { touchAction, userSelect } = document.body.style;
    document.body.style.touchAction = "pan-y pinch-zoom";
    document.body.style.userSelect = "none";
    window.addEventListener("pointerdown", down);
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
    window.addEventListener("pointercancel", up);
    return () => {
      pointers.clear();
      Object.assign(document.body.style, { touchAction, userSelect });
      window.removeEventListener("pointerdown", down);
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
      window.removeEventListener("pointercancel", up);
    };
  }, [overlay, pointers]);

  const onKey = (event: React.KeyboardEvent) => {
    if (event.key === "Escape") return finding || timing ? (setFinding(false), setTiming(false)) : onClose();
    if (overlay) return; // The other keys belong to the page.
    if (event.key === "Tab") {
      // Keep the focus inside the tracker.
      const stops = Array.from(rootRef.current?.querySelectorAll<HTMLElement>("button:not(:disabled), input, a[href]") ?? []);
      const [firstStop, lastStop] = [stops[0], stops[stops.length - 1]];
      const active = document.activeElement;
      if (event.shiftKey ? active === firstStop || active === rootRef.current : active === lastStop) {
        event.preventDefault();
        (event.shiftKey ? lastStop : firstStop)?.focus();
      }
      return;
    }
    if (stage !== "running" || event.target instanceof HTMLInputElement) return;
    const [dx, dy] = { ArrowLeft: [-5, 0], ArrowRight: [5, 0], ArrowUp: [0, 5], ArrowDown: [0, -5] }[event.key] ?? [0, 0];
    if (dx || dy) {
      event.preventDefault();
      live.aim = null;
      if (live.sensors) live.nudge = wrapAngle(live.nudge + dx);
      else {
        live.azimuth += dx;
        live.altitude = Math.max(-89, Math.min(89, live.altitude + dy));
      }
    }
    if (event.key === "+" || event.key === "=") zoomBy(1.2);
    if (event.key === "-") zoomBy(1 / 1.2);
  };

  const where = useMemo(() => (observer ? toHorizonAt(new Date(clock), observer) : null), [observer, clock]);
  const describe = (item: Item) => {
    if (item.project && pinned) return "In front of you";
    if (!where) return "";
    const h = where(item.v);
    const altitude = Math.round(altitudeOf(h));
    if (altitude === 0) return `On the horizon, to the ${compass(azimuthOf(h))}`;
    return altitude > 0 ? `${altitude}° up in the ${compass(azimuthOf(h))}` : `Below the horizon, to the ${compass(azimuthOf(h))}`;
  };
  // The next rise or set, for the Sun, Moon and planets.
  const targetBody = target && target.kind !== "Project" && target.kind !== "Star" && target.kind !== "Constellation" ? (target.id as Astronomy.Body) : null;
  const nextEvent = useMemo(() => {
    if (!targetBody || !observer) return "";
    const now = new Date(minute * 60000);
    const [rise, set] = [1, -1].map((direction) => Astronomy.SearchRiseSet(targetBody, observer, direction, now, 2));
    const [label, at] = rise && (!set || rise.ut < set.ut) ? ["Rises", rise] : ["Sets", set];
    if (!at) return "";
    return `${label} ${at.date.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })}${at.date.toDateString() === now.toDateString() ? "" : live.shift ? " the next day" : " tomorrow"}`;
  }, [targetBody, observer, minute, live]);

  // Mo's stars in front of the visitor, with their names; or back in the sky.
  const bringMo = () => {
    setFinding(false);
    setTiming(false);
    live.aim = null;
    if (pinned) live.pin = null;
    else {
      live.pinNow = true;
      setOverSite(false);
      setTargetId(null);
      countSky("sky_mo");
    }
    setPinned(!pinned);
  };

  const visit = (event: React.MouseEvent, item: Item) => {
    countSky("sky_visit", item.name);
    const { url, handoff } = item.project!;
    if (event.button || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || reducedMotion()) return;
    event.preventDefault();
    const from = live.points.find((point) => point.id === item.id) ?? { x: window.innerWidth / 2, y: window.innerHeight / 2 };
    departByStar(from, handoff ? `${url}?from=mo` : url);
  };

  const photograph = async () => {
    if (!canvasRef.current) return;
    try {
      const file = await takeSkyPhoto(canvasRef.current, camera ? videoRef.current : null, live.zoom);
      if (!openRef.current) return;
      setPhoto(file);
      countSky("sky_photo");
    } catch {
      setMessage("The photo didn't work. Try again.");
    }
  };

  const travelled = playing || Math.abs(shift) > 1000;
  const skyDate = new Date(clock);
  const minutes = skyDate.getHours() * 60 + skyDate.getMinutes();
  const setMinutes = (value: number) => travelTo(new Date(skyDate.getFullYear(), skyDate.getMonth(), skyDate.getDate(), 0, value).getTime());
  const setDay = (year: number, month: number, day: number) => travelTo(new Date(year, month, day, skyDate.getHours(), skyDate.getMinutes()).getTime());
  const stepDays = (days: number) => setDay(skyDate.getFullYear(), skyDate.getMonth(), skyDate.getDate() + days);
  const timeLabel = skyDate.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });

  const search = query.trim().toLowerCase();
  const results = search
    ? items.filter((item) => item.name.toLowerCase().includes(search)).sort((a, b) => Number(b.name.toLowerCase().startsWith(search)) - Number(a.name.toLowerCase().startsWith(search))).slice(0, 30)
    : items.filter((item) => item.kind !== "Star" && item.kind !== "Constellation");

  const hint =
    message ||
    (sensors && compassState === "waiting"
      ? "Lower your phone until it's nearly flat for a moment, so the compass can find north."
      : sensors && compassState === "none"
        ? `This phone has no compass. ${overlay ? "Choose Sky only, then drag" : "Drag"} sideways until the map lines up with the sky.`
        : "");
  const control = `pointer-events-auto shrink-0 rounded-full py-2.5 font-semibold text-white backdrop-blur hover:bg-black/90 ${overlay ? "bg-black/75 px-2.5 text-[13px] md:px-4 md:text-sm" : "bg-black/60 px-3.5 text-sm"}`;

  const step = "h-11 w-11 shrink-0 rounded-full bg-white/10 text-2xl leading-none hover:bg-white/20";

  return createPortal(
    <div
      ref={rootRef}
      role={overlay ? "region" : "dialog"}
      aria-modal={overlay ? undefined : true}
      aria-label="Sky tracker"
      tabIndex={-1}
      onKeyDown={onKey}
      className="select-none text-white outline-none"
      style={{ fontFamily: "Inter, ui-sans-serif, system-ui, sans-serif" }}
      data-sky-ui=""
    >
      <style>{OVERLAY_CSS}</style>
      {/* The sky: behind the page, or over all of it. */}
      <div data-sky-layer="" className="fixed inset-0 overflow-hidden bg-[radial-gradient(ellipse_at_top,#0a1f4d,#04071a_70%)]" style={{ zIndex: overlay ? -1 : 2000 }}>
        <video ref={videoRef} muted playsInline autoPlay aria-hidden="true" className={`absolute inset-0 h-full w-full object-cover ${camera ? "" : "invisible"}`} />
        <canvas
          ref={canvasRef}
          aria-hidden="true"
          className="absolute inset-0 h-full w-full touch-none"
          onPointerDown={(event) => {
            if (overlay) return;
            event.currentTarget.setPointerCapture(event.pointerId);
            onDown(event);
          }}
          onPointerMove={(event) => overlay || onMove(event)}
          onPointerUp={(event) => overlay || onUp(event)}
          onPointerCancel={(event) => overlay || onUp(event)}
          onWheel={(event) => overlay || zoomBy(Math.exp(-event.deltaY * 0.0015))}
        />
      </div>

      <div data-sky-controls="" className="pointer-events-none fixed inset-0 z-[2000]">
      {stage !== "running" && (
        <div className="pointer-events-auto absolute inset-0 flex items-center justify-center overflow-y-auto p-6">
          <div className="max-w-md">
            <h2 className="text-3xl font-semibold leading-tight">See Mo in your sky</h2>
            <p className="mt-4 leading-relaxed text-white/80">
              Point your phone up to see the stars and planets where they really are, with the site floating in front. Ten of the stars are Mo projects you can visit. Your browser will ask to use motion, the camera and your location.
            </p>
            <p className="mt-3 text-sm leading-relaxed text-white/65">All three stay on your device. Nothing is recorded or sent. Never look straight at the Sun.</p>
            <div className="mt-7 flex flex-col gap-3 sm:flex-row">
              <button type="button" onClick={start} disabled={stage === "starting"} className="rounded-full bg-mo-gradient px-7 py-4 font-semibold hover:opacity-90 disabled:opacity-60">
                {stage === "starting" ? "Starting…" : "Start tracking"}
              </button>
              <button type="button" onClick={() => setStage("running")} disabled={stage === "starting"} className="rounded-full border border-white/40 px-7 py-4 font-semibold hover:bg-white/10 disabled:opacity-60">
                Look around by hand
              </button>
            </div>
          </div>
        </div>
      )}

      <div className="pointer-events-none absolute inset-x-0 top-0 flex items-start justify-between gap-3 p-4" style={{ paddingTop: overlay ? "108px" : "max(1rem, env(safe-area-inset-top))" }}>
        <div role="status" className="max-w-sm text-sm leading-relaxed">
          {stage === "running" && hint && (
            <p className="rounded-2xl bg-black/65 px-4 py-3 backdrop-blur">
              {hint}
              {message && (
                <button type="button" onClick={() => setMessage("")} className="pointer-events-auto ml-2 font-semibold underline underline-offset-4">
                  OK
                </button>
              )}
            </p>
          )}
        </div>
        {!overlay && (
          <button type="button" onClick={onClose} className={`shrink-0 ${control}`}>
            Close
          </button>
        )}
      </div>

      {stage === "running" && (
        <div className={`pointer-events-none absolute inset-x-0 flex flex-col items-center gap-3 px-1 py-4 ${overlay ? "bottom-20 md:bottom-0" : "bottom-0"}`} style={{ paddingBottom: "max(1rem, env(safe-area-inset-bottom))" }}>
          {finding ? (
            <div className="pointer-events-auto w-full max-w-md rounded-3xl bg-[#0b0b14]/95 p-4 shadow-2xl">
              <input
                autoFocus
                type="search"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Project, planet, star or constellation"
                aria-label="Find in the sky"
                className="w-full select-text rounded-full border border-white/25 bg-transparent px-5 py-3 text-base text-white outline-none placeholder:text-white/50 focus:border-purple-400"
              />
              <ul className="mt-2 max-h-[38vh] overflow-y-auto">
                {results.map((item) => (
                  <li key={item.id}>
                    <button type="button" onClick={() => lookAt(item)} className="flex w-full items-baseline justify-between gap-4 rounded-xl px-4 py-3 text-left hover:bg-white/10">
                      <span className="font-semibold">{item.name}</span>
                      <span className="text-right text-xs text-white/60">{describe(item)}</span>
                    </button>
                  </li>
                ))}
                {!results.length && <li className="px-4 py-3 text-sm text-white/70">Nothing by that name. Try Jupiter, Vega or Orion.</li>}
              </ul>
            </div>
          ) : timing ? (
            <div className="pointer-events-auto w-full max-w-md rounded-3xl bg-[#0b0b14]/95 p-5 shadow-2xl">
              <div className="flex items-center justify-between gap-2">
                <button type="button" onClick={() => stepDays(-1)} aria-label="Previous day" className={step}>
                  ‹
                </button>
                <input
                  type="date"
                  aria-label="Date"
                  min={FIRST_DAY}
                  max={LAST_DAY}
                  value={dayValue(clock)}
                  onChange={(event) => {
                    // Empty or half-typed dates are left alone.
                    const [year, month, day] = event.target.value.split("-").map(Number);
                    if (year >= 1900 && year <= 2100) setDay(year, month - 1, day);
                  }}
                  className="min-w-0 flex-1 select-text rounded-full border border-white/25 bg-transparent px-4 py-2.5 text-center text-base text-white outline-none [color-scheme:dark] focus:border-purple-400"
                />
                <button type="button" onClick={() => stepDays(1)} aria-label="Next day" className={step}>
                  ›
                </button>
              </div>
              <p className="mt-4 text-center text-2xl font-semibold tabular-nums">{timeLabel}</p>
              <input
                type="range"
                aria-label="Time of day"
                aria-valuetext={timeLabel}
                min={0}
                max={1439}
                step={5}
                value={minutes}
                onChange={(event) => {
                  setPlaying(false);
                  setMinutes(Number(event.target.value));
                }}
                className="mt-2 h-8 w-full accent-purple-500"
              />
              <div className="mt-2 flex justify-center gap-2">
                <button type="button" onClick={() => setPlaying(!playing)} className="rounded-full bg-white/10 px-5 py-2.5 text-sm font-semibold hover:bg-white/20">
                  {playing ? "Pause" : "Play, an hour a second"}
                </button>
                <button type="button" onClick={backToNow} disabled={!travelled} className="rounded-full bg-white/10 px-5 py-2.5 text-sm font-semibold hover:bg-white/20 disabled:opacity-40">
                  Now
                </button>
              </div>
            </div>
          ) : (
            target && (
              <div className="pointer-events-auto w-full max-w-md rounded-3xl bg-[#0b0b14]/90 p-5 shadow-2xl">
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <h3 className="text-xl font-semibold">{target.name}</h3>
                    <p className="mt-1 text-sm text-white/75">
                      {[target.kind === target.name ? "" : target.kind === "Project" ? "Mo project" : target.kind, describe(target), target.magnitude === undefined ? "" : `Magnitude ${target.magnitude.toFixed(1)}`, nextEvent].filter(Boolean).join(" · ")}
                    </p>
                    {target.note && <p className="mt-1 text-sm text-white/75">{target.note}</p>}
                    {target.project && (
                      <a href={target.project.url} onClick={(event) => visit(event, target)} className="mt-4 inline-block rounded-full bg-mo-gradient px-6 py-3 text-sm font-semibold hover:opacity-90">
                        Visit {target.name}
                      </a>
                    )}
                  </div>
                  <button type="button" onClick={() => setTargetId(null)} aria-label={`Stop following ${target.name}`} className="text-2xl leading-none text-white/70 hover:text-white">
                    ×
                  </button>
                </div>
              </div>
            )
          )}
          <div className="flex w-full max-w-md justify-center gap-1.5 px-1">
            <button type="button" onClick={() => setOverSite(!overSite)} className={control}>
              {overSite ? "Sky only" : "Show site"}
            </button>
            {overlay && (
              <label className="pointer-events-auto flex min-w-0 flex-1 items-center gap-2 rounded-full bg-black/75 px-3 text-[13px] font-semibold backdrop-blur">
                <span aria-hidden="true">Site</span>
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={mix}
                  onChange={(event) => setMix(Number(event.target.value))}
                  aria-label={camera ? "Fade between the site and the camera" : "Fade between the site and the sky"}
                  aria-valuetext={mix === 50 ? "Even" : mix < 50 ? `${100 - mix}% site` : `${mix}% ${camera ? "camera" : "sky"}`}
                  className="h-10 w-full min-w-0 touch-none accent-purple-500"
                />
                <span aria-hidden="true">Sky</span>
              </label>
            )}
            {sensors && (
              <button type="button" onClick={() => (camera ? stopCamera() : startCamera())} className={control}>
                {camera ? "Camera off" : "Camera on"}
              </button>
            )}
          </div>
          <div className="flex flex-wrap justify-center gap-1.5">
            <button type="button" onClick={bringMo} aria-pressed={pinned} className={control}>
              {pinned ? "Put Mo back" : "Mo"}
            </button>
            <button type="button" onClick={() => (setFinding(!finding), setTiming(false))} aria-expanded={finding} className={control}>
              {finding ? "Done" : "Find"}
            </button>
            <button type="button" onClick={() => (setTiming(!timing), setFinding(false))} aria-expanded={timing} className={control}>
              {timing ? "Done" : "Time"}
            </button>
            {travelled && !timing && (
              <button type="button" onClick={backToNow} className={control}>
                Back to now
              </button>
            )}
            <button type="button" onClick={photograph} className={control}>
              Photo
            </button>
            {overlay && (
              <button type="button" onClick={onClose} className={control}>
                Close
              </button>
            )}
          </div>
          <p className={overlay ? "sr-only" : "text-center text-xs text-white/65"}>
            {place ? `Sky over ${place.label}${travelled ? `, ${skyDate.toLocaleDateString([], { day: "numeric", month: "short", year: "numeric" })}, ${timeLabel}` : ""}. ` : ""}
            {overlay ? "Tap a star to name it, scroll to read the site." : sensors ? "Drag sideways to line up the map." : "Drag to look around, pinch or scroll to zoom."}
          </p>
        </div>
      )}
      {photo && <SkyPhotoCard file={photo} onClose={() => setPhoto(null)} />}
      </div>
    </div>,
    document.body,
  );
}
