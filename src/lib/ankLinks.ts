// Ank (ank.modevz.ca) is where Mo sign-in and digital identity live: email or
// wallet sign-in, and the account page that shows and links your email and
// wallets. Other Mo pages link here instead of showing their own sign-in UI.
// The Mo ID session cookie is shared across .modevz.ca (src/lib/moAuth.ts), so
// signing in on Ank signs you in on every Mo site.

export const ANK_URL = "https://ank.modevz.ca";
export const ANK_ACCOUNT_URL = `${ANK_URL}/account`;

const MO_DOMAINS = ["modevz.ca", "modevz.com", "moconsultantz.com"];

// Where Ank may send someone back to after signing in: a path on Ank itself,
// or an https page on a Mo domain. Anything else (another site, javascript:,
// "//evil.com") is dropped, so the link can't be used to redirect elsewhere.
export function safeNext(raw: string | null | undefined): string | null {
  if (!raw) return null;
  if (raw.startsWith("/") && !raw.startsWith("//") && !raw.startsWith("/\\")) return raw;
  try {
    const url = new URL(raw);
    const host = url.hostname.toLowerCase();
    const onMo = MO_DOMAINS.some((domain) => host === domain || host.endsWith(`.${domain}`));
    return url.protocol === "https:" && onMo ? url.toString() : null;
  } catch {
    return null;
  }
}

// The Ank sign-in page, returning to `next` (usually the current page).
// The sign-in cookie is set per domain, and Ank lives on modevz.ca, so a page
// on modevz.com or moconsultantz.com comes back as the same page on
// modevz.ca, where the visitor is now signed in.
export function ankSignInUrl(next?: string | null) {
  let back = safeNext(next ?? null);
  if (back?.startsWith("https://")) {
    const url = new URL(back);
    const domain = MO_DOMAINS.find((d) => url.hostname === d || url.hostname.endsWith(`.${d}`));
    if (domain && domain !== "modevz.ca") {
      url.hostname = url.hostname.replace(/^www\./, "").slice(0, -domain.length) + "modevz.ca";
      // Bare moconsultantz.com serves the MoConsultantz pages (/consultantz).
      if (url.hostname === "modevz.ca" && domain === "moconsultantz.com" && !url.pathname.startsWith("/consultantz")) {
        url.pathname = `/consultantz${url.pathname === "/" ? "" : url.pathname}`;
      }
      back = url.toString();
    }
  }
  return back ? `${ANK_URL}/signin?next=${encodeURIComponent(back)}` : `${ANK_URL}/signin`;
}
