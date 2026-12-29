// Makes any page of the site see-through, for the sky tracker behind it. The
// pages are styled in many different ways, so this looks at what is on screen:
// large plain backgrounds become dark glass, and dark text that was sitting on
// them turns white. Pictures, buttons, fields and small things keep their look.
// It only adds data attributes (styled in SkyTracker's CSS), and stopping
// removes them. The home page has its own styling and doesn't need this.

const GLASS = "data-sky-glass";
const INK = "data-sky-ink";
const KEEP = "button, a, input, select, textarea, img, svg, video, canvas, iframe, code, pre, [role=button]";
const SKIP = "[data-sky-ui], body > header, body > footer, footer.fixed, .home, script, style";

function rgba(color: string) {
  const parts = color.match(/[\d.]+/g)?.map(Number) ?? [];
  return { r: parts[0] ?? 0, g: parts[1] ?? 0, b: parts[2] ?? 0, a: color === "transparent" ? 0 : parts[3] ?? 1 };
}

export function makeSeeThrough() {
  const scan = () => {
    const view = window.innerWidth * window.innerHeight;
    // Whether an element's text sits on the sky, or on a background of its own.
    const visit = (element: Element, onSky: boolean) => {
      if (element.matches(SKIP)) return;
      const style = getComputedStyle(element);
      if (element.hasAttribute(GLASS)) onSky = true;
      else {
        const { a } = rgba(style.backgroundColor);
        const picture = style.backgroundImage !== "none";
        const photo = style.backgroundImage.includes("url(");
        if (a > 0.15 || picture) {
          const { width, height } = element.getBoundingClientRect();
          const area = width * height;
          const glass = !photo && !element.matches(KEEP) && style.webkitBackgroundClip !== "text" && area > (picture ? view * 0.3 : 12000);
          if (glass) element.setAttribute(GLASS, "");
          if (glass) onSky = true;
          else if (a > 0.5 || photo || style.webkitBackgroundClip !== "text") onSky = false;
        }
      }
      if (onSky && !element.hasAttribute(INK)) {
        const { r, g, b, a } = rgba(style.color);
        if (a > 0.1 && 0.2126 * r + 0.7152 * g + 0.0722 * b < 150) element.setAttribute(INK, "");
      }
      for (const child of Array.from(element.children)) visit(child, onSky);
    };
    for (const child of Array.from(document.body.children)) visit(child, true);
  };

  let timer = 0;
  const watcher = new MutationObserver(() => {
    window.clearTimeout(timer);
    timer = window.setTimeout(scan, 60);
  });
  scan();
  watcher.observe(document.body, { childList: true, subtree: true });
  return () => {
    window.clearTimeout(timer);
    watcher.disconnect();
    document.querySelectorAll(`[${GLASS}], [${INK}]`).forEach((element) => {
      element.removeAttribute(GLASS);
      element.removeAttribute(INK);
    });
  };
}
