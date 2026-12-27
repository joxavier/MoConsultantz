import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import {
  CHALLENGE_COOKIE,
  LEGACY_SESSION_COOKIE,
  SESSION_COOKIE,
  SESSION_TTL_SECONDS,
  checkCode,
  cookieOptions,
  createSession,
  findAccount,
  linkWalletToAccount,
  rateLimited,
  readChallenge,
} from "@/lib/ankAuth";
import { clientIp, readSession as readMoSession } from "@/lib/moAuth";
import { accountForSignIn } from "@/lib/platform/signin";
import { isEmailSignInAvailable } from "@/lib/platform/emailCode";

// Step 2 of Ank sign-in: check the emailed code and add the email to the
// shared Mo ID session (keeping a wallet already linked to it).
export async function POST(req: Request) {
  const host = req.headers.get("host");
  const body = await req.json().catch(() => null);
  const code = typeof body?.code === "string" ? body.code.slice(0, 20) : "";

  const challenge = readChallenge(cookies().get(CHALLENGE_COOKIE)?.value);
  if (!challenge) {
    return NextResponse.json({ error: "That code has expired. Please request a new one." }, { status: 400 });
  }

  // Five tries per code; after that a new code has to be requested.
  if (rateLimited(`verify:${challenge.i}`, 5, 15 * 60)) {
    const response = NextResponse.json({ error: "Too many tries. Please request a new code." }, { status: 429 });
    response.cookies.set(CHALLENGE_COOKIE, "", cookieOptions(0, host));
    return response;
  }

  // Without an Ank account the code signs in to Mo ID only (when it's on).
  const ankAccount = await findAccount(challenge.e);
  if (!checkCode(challenge, code) || (!ankAccount && !isEmailSignInAvailable())) {
    return NextResponse.json({ error: "That code isn't right. Check the email and try again." }, { status: 400 });
  }

  const response = NextResponse.json({ status: "signed-in" });
  response.cookies.set(CHALLENGE_COOKIE, "", cookieOptions(0, host));
  response.cookies.set(LEGACY_SESSION_COOKIE, "", cookieOptions(0));
  const current = readMoSession(cookies().get(SESSION_COOKIE)?.value);
  // A wallet already signed in to Mo ID gets saved to this account.
  if (current?.w && ankAccount) {
    await linkWalletToAccount(challenge.e, current.w).catch((error) => console.error("Linking wallet to Ank account failed:", error?.message || error));
  }
  const account = await accountForSignIn(current, { kind: "email", value: challenge.e }, "ank", { event: "email_verified", ip: clientIp(req) });
  response.cookies.set(SESSION_COOKIE, createSession(challenge.e, current, account), cookieOptions(SESSION_TTL_SECONDS, host));
  return response;
}
