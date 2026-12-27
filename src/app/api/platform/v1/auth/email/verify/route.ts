import { checkCode, rateLimited, readChallenge } from "@/lib/ankAuth";
import { createSession, readSession } from "@/lib/moAuth";
import { apiError, apiOk, authorize, publicAccount, readBody, str } from "@/lib/platform/api";
import { getAccount, logAuthEvent } from "@/lib/platform/identity";
import { accountForSignIn } from "@/lib/platform/signin";

export const dynamic = "force-dynamic";

// Email sign-in, step 2: check the code. Returns the account and a Mo ID
// session token. Send the visitor's current token as `session` to add the
// email to their account instead of signing in to the email's own account.
export async function POST(req: Request) {
  const auth = authorize(req);
  if ("response" in auth) return auth.response;
  const body = await readBody(req);
  const challenge = readChallenge(str(body.challenge, 2000));
  if (!challenge) return apiError("That code has expired. Please request a new one.", 400);
  if (rateLimited(`platform-email-verify:${challenge.i}`, 5, 15 * 60)) return apiError("Too many tries. Please request a new code.", 429);

  const ip = str(body.ip, 64);
  if (!checkCode(challenge, str(body.code, 20))) {
    await logAuthEvent({ project: auth.project, event: "signin_failed", identity: { kind: "email", value: challenge.e }, ip, ok: false });
    return apiError("That code isn't right. Check the email and try again.", 400);
  }

  const current = readSession(str(body.session, 4000) || undefined);
  const accountId = await accountForSignIn(current, { kind: "email", value: challenge.e }, auth.project, { event: "email_verified", ip });
  const account = accountId ? await getAccount(accountId) : null;
  if (!account) return apiError("Accounts are unavailable right now. Please try again.", 503);
  return apiOk({ token: createSession(current, { email: challenge.e, account: account.id }), account: publicAccount(account) });
}
