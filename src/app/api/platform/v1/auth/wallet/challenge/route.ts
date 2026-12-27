import { createWalletChallenge } from "@/lib/moAuth";
import { isChainAddress, normalizeAddress, normalizeChain } from "@/lib/moChains";
import { apiError, apiOk, authorize, readBody, str } from "@/lib/platform/api";
import { PROJECTS, isProjectDomain } from "@/lib/platform/projects";

export const dynamic = "force-dynamic";

// Wallet sign-in, step 1: the message for the visitor's wallet to sign.
// `domain` is the site the visitor is on (Solana wallets check it), one of
// the project's own domains; it defaults to the project's main one.
export async function POST(req: Request) {
  const auth = authorize(req);
  if ("response" in auth) return auth.response;
  const body = await readBody(req);
  const chain = normalizeChain(str(body.chain, 10) || "solana");
  const address = chain ? normalizeAddress(chain, str(body.address, 120)) : null;
  if (!chain || !address || !isChainAddress(chain, address)) return apiError("That isn't a valid wallet address.", 400);

  const domain = str(body.domain, 253).toLowerCase() || PROJECTS[auth.project].hosts[0];
  if (!isProjectDomain(auth.project, domain)) return apiError(`"${domain}" isn't one of this project's domains.`, 400);

  const { token, message } = createWalletChallenge(address, domain, chain);
  return apiOk({ challenge: token, message, chain, address });
}
