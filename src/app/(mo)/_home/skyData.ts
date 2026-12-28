"use client";
import { useSyncExternalStore } from "react";
import { equatorial, type Vec } from "@/lib/sky";

// What the home page's star map and the sky tracker share: where the visitor
// is, and the stars and constellations (public/starmap.json).
//
// The place starts as the visitor's approximate city (/api/sky/location, no
// permission needed). exactPlace asks the browser instead; that position is
// only used on the page and never sent anywhere. If neither is available it
// is Toronto.

export type Place = { lat: number; lon: number; label: string; exact: boolean };
export type Star = { name?: string; magnitude: number; v: Vec; r: number; alpha: number; color: string; speed: number; phase: number };
export type Constellation = { id: string; name: string; rank: number; at: Vec; lines: Vec[][] };
export type Sky = { stars: Star[]; constellations: Constellation[] };
type SkyFile = {
  stars: [number, number, number, number, string?][];
  constellations: { id: string; name: string; rank: number; at: [number, number]; lines: [number, number][][] }[];
};

const TORONTO: Place = { lat: 43.65, lon: -79.38, label: "Toronto", exact: false };

// One place for every map on the page.
let place: Place | null = null;
let placeRequest: Promise<void> | null = null;
const listeners = new Set<() => void>();
const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => void listeners.delete(listener);
};
const setPlace = (next: Place) => {
  place = next;
  listeners.forEach((listener) => listener());
};
export const usePlace = () => useSyncExternalStore(subscribe, () => place, () => null);

export const exactPlace = () =>
  new Promise<void>((resolve, reject) => {
    if (!navigator.geolocation) return reject(new Error("unsupported"));
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        setPlace({ lat: coords.latitude, lon: coords.longitude, label: "your location", exact: true });
        resolve();
      },
      reject,
      { maximumAge: 600000, timeout: 10000 },
    );
  });

export function findPlace() {
  placeRequest ??= (async () => {
    let approximate = TORONTO;
    try {
      const { location } = await (await fetch("/api/sky/location")).json();
      if (location) approximate = { lat: location.lat, lon: location.lon, label: location.city || "your area", exact: false };
    } catch {
      // Offline or blocked: Toronto's sky.
    }
    if (!place) setPlace(approximate);
    // Allowed on an earlier visit: use it without asking again.
    try {
      const permission = await navigator.permissions.query({ name: "geolocation" });
      if (permission.state === "granted") await exactPlace();
    } catch {
      // Keep the approximate place.
    }
  })();
}

// A star's colour from its B-V index: blue-white through white to orange.
const starColor = (bv: number) => (bv < 0 ? "190,210,255" : bv < 0.4 ? "225,234,255" : bv < 0.9 ? "255,252,244" : bv < 1.3 ? "255,232,204" : "255,208,170");

let skyRequest: Promise<Sky> | null = null;
export function loadSky() {
  skyRequest ??= fetch("/starmap.json")
    .then((response) => {
      if (!response.ok) throw new Error(`starmap.json: ${response.status}`);
      return response.json() as Promise<SkyFile>;
    })
    .then((file) => ({
      stars: file.stars.map(([ra, dec, magnitude, bv, name], index) => ({
        name,
        magnitude,
        v: equatorial(ra, dec),
        r: Math.max(0.5, 2.7 - magnitude * 0.45),
        alpha: Math.max(0.35, Math.min(1, 1.1 - magnitude * 0.14)),
        color: starColor(bv),
        speed: 0.6 + (index % 7) * 0.25,
        phase: index * 2.4,
      })),
      constellations: file.constellations.map((entry) => ({
        ...entry,
        at: equatorial(...entry.at),
        lines: entry.lines.map((line) => line.map(([ra, dec]) => equatorial(ra, dec))),
      })),
    }))
    .catch((error) => {
      skyRequest = null;
      throw error;
    });
  return skyRequest;
}
