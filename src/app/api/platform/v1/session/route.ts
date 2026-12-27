import { readSession } from "@/lib/moAuth";
import { apiError, apiOk, authorize, publicAccount, readBody, str } from "@/lib/platform/api";
import { getAccount } from "@/lib/platform/identity";

export const dynamic = "force-dynamic";

// Checks a Mo ID session token (from a sign-in above, or the mo_session
// cookie on *.modevz.ca) and returns who it belongs to.
export async function POST(req: Request) {
  const auth = authorize(req);
  if ("response" in auth) return auth.response;
  const session = readSession(str((await readBody(req)).token, 4000) || undefined);
  if (!session) return apiError("Not signed in, or the session expired.", 401);
  const account = session.a ? await getAccount(session.a) : null;
  return apiOk({
    session: {
      email: session.e ?? null,
      wallets: { solana: session.w ?? null, sui: session.sui ?? null, xrp: session.xrp ?? null, btc: session.btc ?? null },
      expiresAt: new Date(session.x * 1000).toISOString(),
    },
    account: account ? publicAccount(account) : null,
  });
}
