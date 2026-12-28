import { apiOk, authorize } from "@/lib/platform/api";
import { currenciesFor, providersAvailable, type PaymentProvider } from "@/lib/platform/payments";
import { assetsFor, isChain } from "@/lib/platform/chainPay";

export const dynamic = "force-dynamic";

// Which payment methods are switched on, and the currencies each takes.
export async function GET(req: Request) {
  const auth = authorize(req);
  if ("response" in auth) return auth.response;
  const providers = providersAvailable();
  const methods = providers.flatMap((provider): { provider: PaymentProvider; method: string | null; currencies: readonly string[] }[] =>
    provider === "stripe"
      ? [
          { provider, method: "card", currencies: currenciesFor(provider, "card") },
          { provider, method: "ach", currencies: currenciesFor(provider, "ach") },
        ]
      : isChain(provider)
        ? assetsFor(provider).map((asset) => ({ provider, method: asset, currencies: currenciesFor(provider, asset) }))
        : [{ provider, method: null, currencies: currenciesFor(provider, "") }],
  );
  return apiOk({ methods });
}
