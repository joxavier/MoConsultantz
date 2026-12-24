// The site origin to send customers back to (modevz.ca, mocoin.modevz.ca, a
// Vercel preview, localhost), but never a host named by a forged header.
export function siteOrigin(req: Request) {
  const host = (req.headers.get("host") || "").toLowerCase();
  const trusted = /^(?:[a-z0-9-]+\.)*(?:modevz\.ca|modevz\.com|moconsultantz\.com|vercel\.app)$|^localhost(?::\d+)?$/.test(host);
  if (!trusted) return "https://modevz.ca";
  return `${host.startsWith("localhost") ? "http" : "https"}://${host}`;
}
