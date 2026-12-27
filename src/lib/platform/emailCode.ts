import { Resend } from "resend";
import { CODE_TTL_SECONDS, createChallenge, formatCode, generateCode, isAuthConfigured } from "@/lib/ankAuth";
import { isClickHouseConfigured } from "@/lib/clickhouse";
import { PROJECTS, type ProjectKey } from "@/lib/platform/projects";

// Email code sign-in for Mo ID, for any project: an 8-character one-time code
// by email. The pending code travels as a signed challenge token (a cookie on
// Mo sites, or returned to a project's server by the platform API); only a
// keyed hash of the code is in it. Accounts live in ClickHouse, so this is
// available once CLICKHOUSE_URL is set (Ank keeps its own invite-only flow).

export const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
export const EMAIL_CHALLENGE_COOKIE = "mo_email_challenge";

export const isEmailSignInAvailable = () => isAuthConfigured() && isClickHouseConfigured() && Boolean(process.env.RESEND_API_KEY);

export async function sendSignInCode(email: string, project: ProjectKey): Promise<{ token: string } | { error: string }> {
  const code = generateCode();
  const { token } = createChallenge(email, code);
  const { name, emailFrom } = PROJECTS[project];
  const { error } = await new Resend(process.env.RESEND_API_KEY).emails.send({
    from: emailFrom,
    to: email,
    subject: `Your ${name} sign-in code: ${formatCode(code)}`,
    html: `<p>Your ${name} sign-in code is:</p>
<p style="font-size:28px;font-weight:700;letter-spacing:4px;font-family:monospace">${formatCode(code)}</p>
<p>It expires in ${CODE_TTL_SECONDS / 60} minutes. If you didn't try to sign in, you can ignore this email.</p>
<p style="color:#6b7280;font-size:12px">Mo ID: one sign-in for Mo, Ank, Blot and Metaparlour.</p>`,
    text: `Your ${name} sign-in code is ${formatCode(code)}. It expires in ${CODE_TTL_SECONDS / 60} minutes. If you didn't try to sign in, ignore this email.`,
  });
  if (error) {
    console.error("[mo-id] sign-in code email failed:", error);
    return { error: "We couldn't send your code. Please try again." };
  }
  return { token };
}
