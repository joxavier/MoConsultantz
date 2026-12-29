"use client";
import { useEffect, useRef, useState } from "react";

const TEXT = "Where small business happens.";

// Mo's slogan, typed out when the visitor reaches the bottom of the page, and
// again if they come back to it. Every letter keeps its place from the start,
// so nothing moves. Without JavaScript or with "reduce motion", it is simply there.
export default function Slogan() {
  const ref = useRef<HTMLParagraphElement>(null);
  const [typed, setTyped] = useState(TEXT.length);

  useEffect(() => {
    if (!ref.current || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let timer = 0;
    const type = (count: number) => {
      setTyped(count);
      // Uneven, like a person; a little longer between words.
      if (count < TEXT.length) timer = window.setTimeout(() => type(count + 1), TEXT[count] === " " ? 150 : 55 + Math.random() * 70);
    };
    const watcher = new IntersectionObserver(
      ([entry]) => {
        window.clearTimeout(timer);
        if (entry.isIntersecting) timer = window.setTimeout(() => type(1), 350);
        setTyped(0);
      },
      { threshold: 0.4 },
    );
    watcher.observe(ref.current);
    return () => {
      window.clearTimeout(timer);
      watcher.disconnect();
    };
  }, []);

  let at = 0;
  return (
    <p ref={ref} className="font-display text-4xl font-semibold leading-tight sm:text-6xl">
      <span className="sr-only">{TEXT}</span>
      <span aria-hidden="true">
        {TEXT.split(" ").map((word, index) => {
          const start = at;
          at += word.length + 1;
          return (
            <span key={index}>
              {index > 0 && " "}
              <span className="inline-block whitespace-nowrap">
                {Array.from(word).map((letter, offset) => {
                  const place = start + offset;
                  // The cursor stands after the last letter typed.
                  const cursor = place === typed - 1 || (typed === 0 && place === 0);
                  return (
                    <span key={offset} className="relative">
                      <span style={{ opacity: place < typed ? 1 : 0 }}>{letter}</span>
                      {cursor && <span className={`absolute bottom-[0.08em] top-[0.12em] w-[3px] rounded-full bg-[#a372fb] motion-safe:animate-pulse ${typed ? "-right-1.5" : "left-0"}`} />}
                    </span>
                  );
                })}
              </span>
            </span>
          );
        })}
      </span>
    </p>
  );
}
