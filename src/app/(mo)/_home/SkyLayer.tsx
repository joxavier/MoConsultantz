"use client";
import dynamic from "next/dynamic";
import { useCallback, useEffect, useState } from "react";
import { countSky, OPEN_SKY } from "@/lib/skyEvents";

const SkyTracker = dynamic(() => import("./SkyTracker"), { ssr: false });

// Holds the sky tracker for the whole site, so it stays on as the visitor
// moves between pages. Opened by a button (openSky), or by any address ending
// in #sky, for links and QR codes: modevz.ca/#sky.
export default function SkyLayer() {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const show = () => {
      setOpen(true);
      countSky("sky_open");
    };
    const fromAddress = () => window.location.hash === "#sky" && show();
    fromAddress();
    window.addEventListener(OPEN_SKY, show);
    window.addEventListener("hashchange", fromAddress);
    return () => {
      window.removeEventListener(OPEN_SKY, show);
      window.removeEventListener("hashchange", fromAddress);
    };
  }, []);

  const close = useCallback(() => {
    setOpen(false);
    if (window.location.hash === "#sky") window.history.replaceState(window.history.state, "", window.location.pathname + window.location.search);
  }, []);

  return open ? <SkyTracker onClose={close} /> : null;
}
