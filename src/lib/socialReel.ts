// jmojx's highlight reel on josh.modevz.ca: his 3 most popular / trending
// pieces of content, picked automatically and refreshed every hour.
//
// - YouTube (@realJMOJX): YouTube's public feeds list each video with its
//   view count and publish date, no API key needed. The channel's uploads
//   feed (latest 15), its "popular uploads" playlist and its Shorts playlist
//   are merged so older hits and new Shorts are both in the running.
// - TikTok (@jmojx): TikTok doesn't let a server list a profile's videos, so
//   only the account's totals (followers, likes, videos) are shown, read from
//   the public profile page.
// - Snapchat: Spotlights are picked by hand (JMOJX.spotlights) and played
//   with Snapchat's own embed, which allows any site to show it.
// - Instagram and X have no public way to read posts or views without the
//   account owner's login or paid API access.
//
// Ranking: views / sqrt(days since posted + 1). A recent video picking up
// views ranks high ("trending"); a big older one still holds its place
// ("popular").

export const JMOJX = {
  youtubeHandle: "@realJMOJX",
  youtubeChannelId: "UC6hJutD2Xj7V86jLlBUDxCw",
  tiktok: "jmojx",
  // Hand-picked Snapchat Spotlights (Snapchat won't let a server list them):
  // all play in a row under the reel; `featuredSpotlights` also lead the
  // reel, with the automatic YouTube picks filling the rest. Same picks as
  // his BLOT streamer page.
  spotlights: [
    "https://www.snapchat.com/spotlight/W7_EDlXWTBiXAEEniNoMPwAAYeWpuYW1qdHp6AZ5NmepDAZ5NmenzAAAAAQ",
    "https://www.snapchat.com/spotlight/W7_EDlXWTBiXAEEniNoMPwAAYa3Ntc3lrcWFxAZ9rafqcAZ9rafp7AAAAAQ",
    "https://www.snapchat.com/spotlight/W7_EDlXWTBiXAEEniNoMPwAAYeGFkZGRzd2xsAZ86WoBEAZ86WoArAAAAAQ",
    "https://www.snapchat.com/spotlight/W7_EDlXWTBiXAEEniNoMPwAAYcmZteGd6aWhsAaJ-VbdQAaJ-Vbc7AAAAAA",
  ],
  featuredSpotlights: [
    "https://www.snapchat.com/spotlight/W7_EDlXWTBiXAEEniNoMPwAAYeWpuYW1qdHp6AZ5NmepDAZ5NmenzAAAAAQ",
  ],
};

// The ID of a Snapchat Spotlight link (share links included), or null.
export function spotlightId(link: string) {
  return /snapchat\.com\/spotlight\/([\w-]+)/.exec(link)?.[1] ?? null;
}

const ids = (links: string[]) => links.map(spotlightId).filter((id): id is string => !!id);

export const REEL_REFRESH_SECONDS = 60 * 60;
const FETCH_TIMEOUT_MS = 8000;
const DAY_MS = 24 * 60 * 60 * 1000;

export type ReelItem = {
  platform: "youtube";
  id: string;
  title: string;
  url: string;
  thumbnail: string;
  publishedAt: string; // ISO
  views: number;
  short: boolean;
  score: number;
};

export type TikTokStats = { handle: string; url: string; followers: number; likes: number; videos: number };

export type HighlightReel = {
  items: ReelItem[];
  tiktok: TikTokStats | null;
  spotlights: string[]; // Spotlight IDs
  featuredSpotlights: string[];
  updatedAt: string;
};

const decodeXml = (text: string) =>
  text
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&#(\d+);/g, (_, code) => String.fromCodePoint(Number(code)))
    .replace(/&amp;/g, "&");

// Videos in a YouTube feed (channel uploads or a playlist).
export function parseYouTubeFeed(xml: string) {
  const items: Omit<ReelItem, "score">[] = [];
  const entries = /<entry>([\s\S]*?)<\/entry>/g;
  for (let match = entries.exec(xml); match; match = entries.exec(xml)) {
    const entry = match[1];
    const id = entry.match(/<yt:videoId>([\w-]{11})<\/yt:videoId>/)?.[1];
    const publishedAt = entry.match(/<published>([^<]+)<\/published>/)?.[1];
    if (!id || !publishedAt) continue;
    const link = entry.match(/<link rel="alternate" href="([^"]+)"/)?.[1] ?? "";
    const short = link.includes("/shorts/");
    items.push({
      platform: "youtube",
      id,
      title: decodeXml(entry.match(/<title>([\s\S]*?)<\/title>/)?.[1] ?? "").trim(),
      url: short ? `https://www.youtube.com/shorts/${id}` : `https://www.youtube.com/watch?v=${id}`,
      thumbnail: `https://i.ytimg.com/vi/${id}/hqdefault.jpg`,
      publishedAt,
      views: Number(entry.match(/<media:statistics views="(\d+)"/)?.[1] ?? 0),
      short,
    });
  }
  return items;
}

export function trendScore(views: number, publishedAt: string, now = Date.now()) {
  const ageDays = Math.max(0, (now - Date.parse(publishedAt)) / DAY_MS);
  return views / Math.sqrt(ageDays + 1);
}

// The top `count` videos across feeds: each video once (its highest view
// count), best score first; videos nobody has watched yet are left out.
export function pickHighlights(feeds: Omit<ReelItem, "score">[][], now = Date.now(), count = 3): ReelItem[] {
  const byId = new Map<string, Omit<ReelItem, "score">>();
  for (const item of feeds.flat()) {
    const seen = byId.get(item.id);
    if (!seen || item.views > seen.views) byId.set(item.id, { ...seen, ...item, short: item.short || !!seen?.short });
  }
  return Array.from(byId.values())
    .filter((item) => item.views > 0)
    .map((item) => ({ ...item, score: trendScore(item.views, item.publishedAt, now) }))
    .sort((a, b) => b.score - a.score || b.views - a.views)
    .slice(0, count);
}

// TikTok account totals from the profile page's embedded data.
export function parseTikTokStats(html: string, handle: string): TikTokStats | null {
  const stats = html.match(/"stats":\{[^}]*\}/)?.[0];
  if (!stats) return null;
  const num = (key: string) => Number(stats.match(new RegExp(`"${key}":(\\d+)`))?.[1] ?? NaN);
  const followers = num("followerCount");
  const likes = num("heartCount");
  const videos = num("videoCount");
  if (![followers, likes, videos].every(Number.isFinite)) return null;
  return { handle, url: `https://www.tiktok.com/@${handle}`, followers, likes, videos };
}

async function fetchText(url: string, init: RequestInit = {}) {
  try {
    const response = await fetch(url, {
      ...init,
      signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
      // Cached by Next.js and refreshed in the background every hour.
      next: { revalidate: REEL_REFRESH_SECONDS },
    } as RequestInit);
    return response.ok ? await response.text() : "";
  } catch {
    return "";
  }
}

const BROWSER = {
  "user-agent":
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36",
  "accept-language": "en-US,en;q=0.9",
};

// The reel. Never throws: a source that can't be read is just left out.
export async function getHighlightReel(now = Date.now()): Promise<HighlightReel> {
  const channel = JMOJX.youtubeChannelId;
  const playlist = (prefix: string) => `${prefix}${channel.slice(2)}`;
  const [uploads, popular, shorts, tiktokPage] = await Promise.all([
    fetchText(`https://www.youtube.com/feeds/videos.xml?channel_id=${channel}`),
    fetchText(`https://www.youtube.com/feeds/videos.xml?playlist_id=${playlist("UULP")}`),
    fetchText(`https://www.youtube.com/feeds/videos.xml?playlist_id=${playlist("UUSH")}`),
    fetchText(`https://www.tiktok.com/@${JMOJX.tiktok}`, { headers: BROWSER }),
  ]);
  return {
    items: pickHighlights([uploads, popular, shorts].map(parseYouTubeFeed), now),
    tiktok: parseTikTokStats(tiktokPage, JMOJX.tiktok),
    spotlights: ids(JMOJX.spotlights),
    featuredSpotlights: ids(JMOJX.featuredSpotlights),
    updatedAt: new Date(now).toISOString(),
  };
}
