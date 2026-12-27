import { NextResponse } from "next/server";
import { CODE_TTL_SECONDS, normalizeEmail, rateLimited } from "@/lib/ankAuth";
import { clientIp, cookieOptions } from "@/lib/moAuth";
import { EMAIL_CHALLENGE_COOKIE, EMAIL_PATTERN, isEmailSignInAvailable, sendSignInCode } from "@/lib/platform/emailCode";
import { logAuthEvent } from "@/lib/platform/identity";
import { projectForHost } from "@/lib/platform/projects";

// Mo ID email sign-in, step 1: email a one-time code to any address.
export async function POST(req: Request) {
  if (!isEmailSignInAvailable()) {
    return NextResponse.json({ error: "Email sign-in isn't available yet." }, { status: 503 });
  }
  const body = await req.json().catch(() => null);
  const email = typeof body?.email === "string" ? normalizeEmail(body.email) : "";
  if (!EMAIL_PATTERN.test(email) || email.length > 200) {
    return NextResponse.json({ error: "Please enter a valid email address." }, { status: 400 });
  }
  const ip = clientIp(req) || "unknown";
  if (rateLimited(`mo-email:${email}`, 5, 15 * 60) || rateLimited(`mo-email-ip:${ip}`, 20, 15 * 60)) {
    return NextResponse.json({ error: "Too many attempts. Please wait a few minutes and try again." }, { status: 429 });
  }

  const host = req.headers.get("host");
  const project = projectForHost(host);
  const sent = await sendSignInCode(email, project);
  if ("error" in sent) return NextResponse.json({ error: sent.error }, { status: 502 });
  await logAuthEvent({ project, event: "email_code_sent", identity: { kind: "email", value: email }, ip });

  const response = NextResponse.json({ status: "code" });
  response.cookies.set(EMAIL_CHALLENGE_COOKIE, sent.token, cookieOptions(CODE_TTL_SECONDS, host));
  return response;
}
