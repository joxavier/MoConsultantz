import { createSession, readSession, readWalletChallenge, walletMessage, type WalletChain } from "@/lib/moAuth";
import { verifyChainSignature } from "@/lib/moChains";
import { apiError, apiOk, authorize, publicAccount, readBody, str } from "@/lib/platform/api";
import { getAccount, logAuthEvent } from "@/lib/platform/identity";
import { accountForSignIn } from "@/lib/platform/signin";

export const dynamic = "force-dynamic";

// Wallet sign-in, step 2: check the signature over the challenge's message.
// Signatures: Solana and Sui base64; XRP hex plus `publicKey`;
// Bitcoin base64 (BIP-322 or BIP-137). Returns the account and a session token.
export async function POST(req: Request) {
  const auth = authorize(req);
  if ("response" in auth) return auth.response;
  const body = await readBody(req);
  const challenge = readWalletChallenge(str(body.challenge, 2000));
  if (!challenge) return apiError("The sign-in request expired. Please try again.", 400);
  const chain: WalletChain = challenge.c ?? "solana";

  const ip = str(body.ip, 64);
  const ok = await verifyChainSignature({ chain, address: challenge.w, message: walletMessage(challenge), signature: str(body.signature, 4000), publicKey: str(body.publicKey, 200) || undefined });
  if (!ok) {
    await logAuthEvent({ project: auth.project, event: "signin_failed", identity: { kind: chain, value: challenge.w }, ip, ok: false });
    return apiError("The wallet signature didn't match.", 401);
  }

  const current = readSession(str(body.session, 4000) || undefined);
  const accountId = await accountForSignIn(current, { kind: chain, value: challenge.w }, auth.project, { event: "wallet_verified", ip });
  const account = accountId ? await getAccount(accountId) : null;
  if (!account) return apiError("Accounts are unavailable right now. Please try again.", 503);
  const added = chain === "solana" ? { wallet: challenge.w } : { [chain]: challenge.w };
  return apiOk({ token: createSession(current, { ...added, account: account.id }), account: publicAccount(account) });
}
