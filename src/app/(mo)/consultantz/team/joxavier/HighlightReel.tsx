"use client";

import { useState } from "react";
import { FaPlay, FaSnapchat } from "react-icons/fa6";
import { CredibilityBar } from "./CredibilityBar";
import type { HighlightReel as Reel } from "@/lib/socialReel";

const compact = new Intl.NumberFormat("en", { notation: "compact", maximumFractionDigits: 1 });

function ago(iso: string, now: string) {
  const days = Math.max(0, Math.round((Date.parse(now) - Date.parse(iso)) / 86_400_000));
  const rtf = new Intl.RelativeTimeFormat("en", { numeric: "auto" });
  if (days < 7) return rtf.format(-days, "day");
  if (days < 60) return rtf.format(-Math.round(days / 7), "week");
  if (days < 730) return rtf.format(-Math.round(days / 30), "month");
  return rtf.format(-Math.round(days / 365), "year");
}

// The highlight reel section: the "previously worked with" logos, then
// jmojx's reel (src/lib/socialReel.ts): 3 cards, hand-picked
// Snapchat Spotlights first, then his most popular / trending YouTube videos,
// picked automatically. Each card plays in place when tapped.
// A swipeable row on phones, three across from tablet size up.
// A Snapchat Spotlight played with Snapchat's own embed, linking to Snapchat.
function Spotlight({ id, rank, aspect }: { id: string; rank?: number; aspect: string }) {
  return (
    <div className="h-full overflow-hidden rounded-3xl border border-[var(--jx-line)] bg-[var(--jx-card)] shadow-[6px_8px_28px_rgba(0,0,0,0.08)]">
      <div className={`relative ${aspect} bg-gradient-to-b from-[#fffc00]/25 to-black`}>
        <iframe
          src={`https://www.snapchat.com/spotlight/${id}/embed`}
          title="Snapchat Spotlight"
          className="absolute inset-0 h-full w-full"
          loading="lazy"
          allow="autoplay; encrypted-media; fullscreen"
          allowFullScreen
        />
        {rank !== undefined && (
          <span className="pointer-events-none absolute left-3 top-3 rounded-full bg-black/70 px-2.5 py-1 text-xs font-bold text-white">
            #{rank}
            {rank === 1 ? " Trending" : ""}
          </span>
        )}
      </div>
      <a
        href={`https://www.snapchat.com/spotlight/${id}`}
        target="_blank"
        rel="noopener noreferrer"
        className="flex items-center justify-between gap-2 p-4 font-semibold hover:underline"
      >
        <span className="inline-flex items-center gap-2">
          <FaSnapchat /> Snapchat Spotlight
        </span>
        <span className="rounded-full bg-[#fffc00] px-2 py-0.5 text-[11px] font-black uppercase text-black">Watch</span>
      </a>
    </div>
  );
}

export default function HighlightReel({ reel }: { reel: Reel }) {
  const [playing, setPlaying] = useState<string | null>(null);
  const pinned = reel.featuredSpotlights.slice(0, 3);
  const picks = reel.items.slice(0, Math.max(0, 3 - pinned.length));

  return (
    <section aria-labelledby="reel-title" className="px-5 pb-16 sm:px-8">
      <div className="mx-auto max-w-5xl">
        <h2
          id="reel-title"
          className="mb-6 bg-gradient-to-r from-[#8a2be2] to-[#4169e1] bg-clip-text text-3xl font-bold text-transparent sm:text-4xl dark:from-[#b58cff] dark:to-[#7b93ff]"
        >
          Highlight reel
        </h2>

        {/* Previously worked with, on top of the media */}
        <div className="mb-8">
          <p className="mb-2 text-xs font-semibold uppercase tracking-[0.15em] text-[var(--jx-muted,#6b7280)]">
            Previously worked with
          </p>
          <CredibilityBar embedded />
        </div>

        {pinned.length + picks.length > 0 && (
          <ol className="-mx-5 flex snap-x snap-mandatory scroll-pl-5 gap-4 overflow-x-auto px-5 pb-3 sm:mx-0 sm:grid sm:grid-cols-3 sm:gap-5 sm:overflow-visible sm:px-0 sm:pb-0">
            {pinned.map((id, index) => (
              <li key={`spotlight-${id}`} className="w-[72%] shrink-0 snap-start sm:w-auto">
                <Spotlight id={id} rank={index + 1} aspect="aspect-[4/5]" />
              </li>
            ))}
            {picks.map((item, i) => ({ item, index: i + pinned.length })).map(({ item, index }) => (
              <li
                key={item.id}
                className="w-[72%] shrink-0 snap-start overflow-hidden rounded-3xl border border-[var(--jx-line)] bg-[var(--jx-card)] shadow-[6px_8px_28px_rgba(0,0,0,0.08)] sm:w-auto"
              >
                <div className="relative aspect-[4/5] bg-black">
                  {playing === item.id ? (
                    <iframe
                      src={`https://www.youtube-nocookie.com/embed/${item.id}?autoplay=1&playsinline=1&rel=0`}
                      title={item.title || "jmojx video"}
                      className="absolute inset-0 h-full w-full"
                      allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
                      allowFullScreen
                    />
                  ) : (
                    <button
                      type="button"
                      onClick={() => setPlaying(item.id)}
                      className="group absolute inset-0 block h-full w-full"
                      aria-label={`Play ${item.title || "video"}`}
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={item.thumbnail} alt="" loading="lazy" className="h-full w-full object-cover opacity-90 transition group-hover:opacity-100" />
                      <span className="absolute left-3 top-3 rounded-full bg-black/70 px-2.5 py-1 text-xs font-bold text-white">
                        #{index + 1} {index === 0 ? "Trending" : ""}
                      </span>
                      <span className="absolute right-3 top-3 rounded-full bg-[#ff0033] px-2 py-1 text-[11px] font-bold uppercase text-white">
                        {item.short ? "Short" : "Video"}
                      </span>
                      <span className="absolute inset-0 m-auto flex h-14 w-14 items-center justify-center rounded-full bg-white/90 text-black shadow-lg transition group-hover:scale-110">
                        <FaPlay className="ml-1 h-5 w-5" />
                      </span>
                    </button>
                  )}
                </div>
                <div className="space-y-1 p-4">
                  <a
                    href={item.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="line-clamp-2 font-semibold hover:underline"
                  >
                    {item.title || "Untitled"}
                  </a>
                  <p className="text-sm text-[var(--jx-muted,#6b7280)]">
                    {compact.format(item.views)} views · {ago(item.publishedAt, reel.updatedAt)}
                  </p>
                </div>
              </li>
            ))}
          </ol>
        )}

      </div>
    </section>
  );
}
