import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { checkCode, rateLimited, readChallenge } from "@/lib/ankAuth";
import { SESSION_COOKIE, SESSION_TTL_SECONDS, clientIp, cookieOptions, createSession, readSession } from "@/lib/moAuth";
import { EMAIL_CHALLENGE_COOKIE } from "@/lib/platform/emailCode";
import { logAuthEvent } from "@/lib/platform/identity";
import { projectForHost } from "@/lib/platform/projects";
import { accountForSignIn } from "@/lib/platform/signin";

// Mo ID email sign-in, step 2: check the code, then sign in to the account
// that email belongs to (created on first sign-in), keeping any wallets
// already in the session.
export async function POST(req: Request) {
  const host = req.headers.get("host");
  const project = projectForHost(host);
  const body = await req.json().catch(() => null);
  const code = typeof body?.code === "string" ? body.code.slice(0, 20) : "";

  const challenge = readChallenge(cookies().get(EMAIL_CHALLENGE_COOKIE)?.value);
  if (!challenge) return NextResponse.json({ error: "That code has expired. Please request a new one." }, { status: 400 });

  // Five tries per code.
  if (rateLimited(`mo-email-verify:${challenge.i}`, 5, 15 * 60)) {
    const response = NextResponse.json({ error: "Too many tries. Please request a new code." }, { status: 429 });
    response.cookies.set(EMAIL_CHALLENGE_COOKIE, "", cookieOptions(0, host));
    return response;
  }
  if (!checkCode(challenge, code)) {
    await logAuthEvent({ project, event: "signin_failed", identity: { kind: "email", value: challenge.e }, ip: clientIp(req), ok: false });
    return NextResponse.json({ error: "That code isn't right. Check the email and try again." }, { status: 400 });
  }

  const current = readSession(cookies().get(SESSION_COOKIE)?.value);
  const account = await accountForSignIn(current, { kind: "email", value: challenge.e }, project, { event: "email_verified", ip: clientIp(req) });
  const response = NextResponse.json({ status: "signed-in", email: challenge.e });
  response.cookies.set(EMAIL_CHALLENGE_COOKIE, "", cookieOptions(0, host));
  response.cookies.set(SESSION_COOKIE, createSession(current, { email: challenge.e, ...(account ? { account } : {}) }), cookieOptions(SESSION_TTL_SECONDS, host));
  return response;
}
