// Opening the sky tracker from anywhere on the site, and counting its use.

export const OPEN_SKY = "mo:open-sky";
export const openSky = () => window.dispatchEvent(new Event(OPEN_SKY));

// Counts what the tracker is used for, in the site's Google tag. Only the
// action, and a project's name if there is one: never the visitor's place,
// what the camera sees, or which stars they looked at.
export function countSky(action: "sky_open" | "sky_start" | "sky_mo" | "sky_project" | "sky_visit" | "sky_photo", project?: string) {
  const page = window as unknown as { dataLayer?: unknown[] };
  page.dataLayer = page.dataLayer || [];
  const layer = page.dataLayer;
  // Google's tag only reads the `arguments` object, not an array.
  (function (..._: unknown[]) {
    // eslint-disable-next-line prefer-rest-params
    layer.push(arguments);
  })("event", action, project ? { project } : {});
}
