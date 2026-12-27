import { CODE_TTL_SECONDS, normalizeEmail, rateLimited } from "@/lib/ankAuth";
import { apiError, apiOk, authorize, readBody, str } from "@/lib/platform/api";
import { EMAIL_PATTERN, sendSignInCode } from "@/lib/platform/emailCode";
import { logAuthEvent } from "@/lib/platform/identity";

export const dynamic = "force-dynamic";

// Email sign-in, step 1: email a one-time code. Returns `challenge`, which the
// project keeps (e.g. in its own cookie) and sends back with the code.
export async function POST(req: Request) {
  const auth = authorize(req);
  if ("response" in auth) return auth.response;
  if (!process.env.RESEND_API_KEY) return apiError("Email sign-in isn't set up yet.", 503);

  const body = await readBody(req);
  const email = normalizeEmail(str(body.email, 200));
  if (!EMAIL_PATTERN.test(email)) return apiError("Please enter a valid email address.", 400);
  if (rateLimited(`platform-email:${email}`, 5, 15 * 60)) return apiError("Too many codes for this email. Please wait a few minutes.", 429);

  const sent = await sendSignInCode(email, auth.project);
  if ("error" in sent) return apiError(sent.error, 502);
  await logAuthEvent({ project: auth.project, event: "email_code_sent", identity: { kind: "email", value: email }, ip: str(body.ip, 64) });
  return apiOk({ challenge: sent.token, expiresIn: CODE_TTL_SECONDS });
}
