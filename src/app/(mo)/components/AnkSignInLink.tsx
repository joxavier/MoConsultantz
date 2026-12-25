"use client";

import { useEffect, useState } from "react";
import { ankSignInUrl } from "@/lib/ankLinks";

// "Sign in with Ank": sign-in lives on Ank, which sends the visitor back to
// this page afterwards (src/lib/ankLinks.ts).
export default function AnkSignInLink({ className = "", children = "Sign in with Ank" }: { className?: string; children?: React.ReactNode }) {
  const [href, setHref] = useState(ankSignInUrl());
  useEffect(() => setHref(ankSignInUrl(window.location.href)), []);
  return (
    <a href={href} className={className}>
      {children}
    </a>
  );
}
