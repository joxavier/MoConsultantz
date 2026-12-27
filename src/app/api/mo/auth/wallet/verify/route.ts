import { NextResponse } from "next/server";
import { linkWalletToAccount } from "@/lib/ankAuth";
import { cookies } from "next/headers";
import {
  SESSION_COOKIE,
  SESSION_TTL_SECONDS,
  WALLET_CHALLENGE_COOKIE,
  clientIp,
  cookieOptions,
  createSession,
  getHolderStatus,
  rateLimited,
  readSession,
  readWalletChallenge,
  walletMessage,
} from "@/lib/moAuth";
import { verifyChainSignature } from "@/lib/moChains";
import { projectForHost } from "@/lib/platform/projects";
import { accountForSignIn } from "@/lib/platform/signin";

// Step 2 of wallet sign-in: check the wallet's signature over the challenge
// message (Solana, Sui or XRP), then add the wallet to the Mo ID session,
// keeping any email or wallets on other chains already in it.
export async function POST(req: Request) {
  const host = req.headers.get("host");
  if (rateLimited(`wallet-verify:${clientIp(req)}`, 20, 10 * 60)) {
    return NextResponse.json({ error: "Too many sign-in attempts. Try again in a few minutes." }, { status: 429 });
  }

  const challenge = readWalletChallenge(cookies().get(WALLET_CHALLENGE_COOKIE)?.value);
  if (!challenge) {
    return NextResponse.json({ error: "The sign-in request expired. Please try again." }, { status: 400 });
  }

  const body = await req.json().catch(() => null);
  const signature = typeof body?.signature === "string" ? body.signature.slice(0, 512) : "";
  const publicKey = typeof body?.publicKey === "string" ? body.publicKey.slice(0, 140) : undefined;
  const chain = challenge.c ?? "solana";

  // The challenge is single-use: cleared whether or not the signature checks out.
  const fail = (error: string) => {
    const response = NextResponse.json({ error }, { status: 401 });
    response.cookies.set(WALLET_CHALLENGE_COOKIE, "", cookieOptions(0, host));
    return response;
  };
  if (!(await verifyChainSignature({ chain, address: challenge.w, message: walletMessage(challenge), signature, publicKey }))) {
    return fail("The wallet signature didn't match. Please try again.");
  }

  const current = readSession(cookies().get(SESSION_COOKIE)?.value);
  // Signed in by email too: save the wallet to that Ank account, so the
  // wallet alone signs in to it next time (web3 login).
  if (current?.e && chain === "solana") {
    await linkWalletToAccount(current.e, challenge.w).catch((error) => console.error("Linking wallet to Ank account failed:", error?.message || error));
  }
  // The Mo ID account (ClickHouse), found, created or extended with this wallet.
  const account = await accountForSignIn(current, { kind: chain, value: challenge.w }, projectForHost(host), { event: "wallet_verified", ip: clientIp(req) });
  // MoCoin is on Solana, so only a Solana wallet can be a holder.
  const holder = chain === "solana" ? await getHolderStatus(challenge.w) : null;
  const added = { ...(chain === "solana" ? { wallet: challenge.w } : { [chain]: challenge.w }), ...(account ? { account } : {}) };
  const response = NextResponse.json({ status: "signed-in", chain, wallet: challenge.w, holder });
  response.cookies.set(WALLET_CHALLENGE_COOKIE, "", cookieOptions(0, host));
  response.cookies.set(SESSION_COOKIE, createSession(current, added), cookieOptions(SESSION_TTL_SECONDS, host));
  return response;
}
