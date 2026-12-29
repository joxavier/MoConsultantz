import { reducedMotion } from "@/lib/starHandoff";

// Each project's place in the home page's ecosystem section has this id, so
// modevz.ca/#project-ank also leads there.
export const projectId = (name: string) => `project-${name.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`;

let lit = 0;

// Scrolls smoothly to a project's place on the home page and lights it up.
// False if this page doesn't have it.
export function goToProject(name: string) {
  const place = document.getElementById(projectId(name));
  if (!place) return false;
  const { top, height } = place.getBoundingClientRect();
  // In the middle of the screen, or from its top if it is too tall for that.
  const above = Math.max(110, (window.innerHeight - height) / 2);
  window.scrollTo({ top: top + window.scrollY - above, behavior: reducedMotion() ? "instant" : "smooth" });
  (place.matches("a") ? place : place.querySelector<HTMLElement>("a"))?.focus({ preventScroll: true });

  document.querySelectorAll("[data-project-lit]").forEach((other) => other.removeAttribute("data-project-lit"));
  place.setAttribute("data-project-lit", "");
  window.clearTimeout(lit);
  lit = window.setTimeout(() => place.removeAttribute("data-project-lit"), 4000);
  return true;
}
