"use client"
import { useEffect, useRef } from "react";
import { signIn } from "next-auth/react";
import AnkLogo from "../../AnkLogo";

// Google sign-in for Mo ID, step 1: hands the visitor to Google through
// NextAuth, which returns to /api/mo/auth/google (step 2) to add the
// verified email to Mo ID. On ank.modevz.ca this is /signin/google; the Ank
// sign-in page links to it on modevz.ca, so Google's return address is
// modevz.ca and the sign-in cookie covers every *.modevz.ca site.
export default function GoogleSignInBridge() {
  const started = useRef(false);

  useEffect(() => {
    if (started.current) return;
    started.current = true;
    const next = new URLSearchParams(window.location.search).get("next") ?? "";
    signIn("google", { callbackUrl: `/api/mo/auth/google?next=${encodeURIComponent(next)}` }, { prompt: "select_account" });
  }, []);

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-950 via-black to-slate-900 flex flex-col items-center justify-center gap-6 px-4">
      <AnkLogo size="lg" />
      <p role="status" className="text-gray-300">Taking you to Google…</p>
    </div>
  );
}
