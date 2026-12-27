import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { LEGACY_SESSION_COOKIE, SESSION_COOKIE, SESSION_TTL_SECONDS, cookieOptions, createSession, findAccount, linkWalletToAccount } from "@/lib/ankAuth";
import { clientIp, isAuthConfigured, readSession as readMoSession } from "@/lib/moAuth";
import { ANK_ACCOUNT_URL, safeNext } from "@/lib/ankLinks";
import { accountForSignIn } from "@/lib/platform/signin";

export const dynamic = "force-dynamic";

// Google sign-in for Mo ID, step 2. The bridge page (devz/ank/signin/google)
// sends the visitor through Google with NextAuth and back here. The email
// Google verified is added to the shared Mo ID session, the same way an
// emailed code does (/api/ank/auth/verify), and the visitor goes on to
// ?next= (a Mo page, checked by safeNext) or their Ank account page.
//
// The NextAuth session is only the hand-over: it's cleared here so Mo ID is
// the one sign-in, and the next Google sign-in asks which account to use.
export async function GET(req: NextRequest) {
  const host = req.headers.get("host");
  const next = safeNext(req.nextUrl.searchParams.get("next"));
  const destination = new URL(next ?? ANK_ACCOUNT_URL, req.nextUrl.origin);

  const google = await getServerSession(authOptions);
  const email = google?.user?.email?.trim().toLowerCase();
  if (!email || !isAuthConfigured()) {
    const failed = new URL("/devz/ank/signin", req.nextUrl.origin);
    failed.searchParams.set("error", "google");
    if (next) failed.searchParams.set("next", next);
    return NextResponse.redirect(failed);
  }

  const current = readMoSession(req.cookies.get(SESSION_COOKIE)?.value);
  // A wallet already signed in to Mo ID gets saved to this Ank account.
  if (current?.w && (await findAccount(email).catch(() => undefined))) {
    await linkWalletToAccount(email, current.w).catch((error) => console.error("Linking wallet to Ank account failed:", error?.message || error));
  }

  const response = NextResponse.redirect(destination);
  // Google verified the email, so it counts as an email sign-in for Mo ID.
  const account = await accountForSignIn(current, { kind: "email", value: email }, "ank", { event: "email_verified", ip: clientIp(req) });
  response.cookies.set(SESSION_COOKIE, createSession(email, current, account), cookieOptions(SESSION_TTL_SECONDS, host));
  response.cookies.set(LEGACY_SESSION_COOKIE, "", cookieOptions(0));
  for (const cookie of req.cookies.getAll()) {
    if (/^(__Secure-)?next-auth\.session-token(\.\d+)?$/.test(cookie.name)) {
      response.cookies.set(cookie.name, "", { path: "/", maxAge: 0, secure: cookie.name.startsWith("__Secure-") });
    }
  }
  return response;
}
