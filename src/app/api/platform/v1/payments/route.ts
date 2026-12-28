import { apiError, apiOk, authorize, readBody, str } from "@/lib/platform/api";
import { getAccount } from "@/lib/platform/identity";
import { CURRENCIES, MAX_CENTS, MIN_CENTS, currenciesFor, listPayments, providersAvailable, publicPayment, startCheckout, type PaymentMethod, type PaymentProvider } from "@/lib/platform/payments";
import { isProjectDomain } from "@/lib/platform/projects";
import { DEFAULT_ASSET, assetsFor, isChain } from "@/lib/platform/chainPay";
import { siteOrigin } from "@/lib/siteOrigin";

export const dynamic = "force-dynamic";

// A project's page on one of its own domains (https only).
function projectUrl(project: Parameters<typeof isProjectDomain>[0], value: string) {
  try {
    const url = new URL(value);
    return url.protocol === "https:" && isProjectDomain(project, url.hostname) ? url.toString() : null;
  } catch {
    return null;
  }
}

// Start a checkout: returns the payment and the URL to send the customer to
// (Stripe Checkout, PayPal, or Mo's page with e-Transfer / bank deposit
// instructions). They come back to successUrl or cancelUrl with
// ?payment=<id>; read the payment (GET /payments/<id>) before fulfilling.
export async function POST(req: Request) {
  const auth = authorize(req);
  if ("response" in auth) return auth.response;
  const body = await readBody(req);

  const provider = str(body.provider, 10) as PaymentProvider;
  if (!providersAvailable().includes(provider)) return apiError(`provider must be one of: ${providersAvailable().join(", ") || "none set up yet"}.`, 400);
  const method = (provider === "stripe" ? str(body.method, 10) || "card" : isChain(provider) ? str(body.method, 10) || DEFAULT_ASSET[provider] : "") as PaymentMethod;
  if (provider === "stripe" && method !== "card" && method !== "ach") return apiError("method must be card or ach.", 400);
  if (isChain(provider) && !(assetsFor(provider) as string[]).includes(method)) return apiError(`method must be one of: ${assetsFor(provider).join(", ")}.`, 400);
  const allowed = currenciesFor(provider, method);
  const currency = (str(body.currency, 3) || allowed[0]).toLowerCase() as (typeof CURRENCIES)[number];
  if (!allowed.includes(currency)) return apiError(`currency must be ${allowed.join(" or ")} for this payment method.`, 400);
  const amountCents = Number(body.amountCents);
  if (!Number.isInteger(amountCents) || amountCents < MIN_CENTS || amountCents > MAX_CENTS) return apiError(`amountCents must be a whole number from ${MIN_CENTS} to ${MAX_CENTS}.`, 400);
  const description = str(body.description, 200);
  if (!description) return apiError("description is required.", 400);
  const successUrl = projectUrl(auth.project, str(body.successUrl, 1000));
  const cancelUrl = projectUrl(auth.project, str(body.cancelUrl, 1000));
  if (!successUrl || !cancelUrl) return apiError("successUrl and cancelUrl must be https pages on this project's domains.", 400);

  const email = str(body.email, 200).toLowerCase();
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return apiError("That email isn't valid.", 400);
  const accountId = str(body.accountId, 36);
  if (accountId) {
    const account = await getAccount(accountId).catch(() => null);
    if (!account || !account.projects.includes(auth.project)) return apiError("Unknown account.", 400);
  }
  const metadata: Record<string, string> = {};
  if (body.metadata && typeof body.metadata === "object") {
    for (const [key, value] of Object.entries(body.metadata as Record<string, unknown>).slice(0, 20)) {
      if (typeof value === "string" || typeof value === "number") metadata[key.slice(0, 40)] = String(value).slice(0, 500);
    }
  }

  try {
    const { payment, url } = await startCheckout({
      project: auth.project,
      provider,
      method,
      amountCents,
      currency,
      description,
      reference: str(body.reference, 200) || undefined,
      email: email || undefined,
      accountId: accountId || undefined,
      successUrl,
      cancelUrl,
      metadata,
      origin: siteOrigin(req),
    });
    return apiOk({ payment: publicPayment(payment), url });
  } catch (error: any) {
    console.error("[payments] checkout failed:", error?.message || error);
    return apiError("The checkout couldn't be started. Please try again.", 502);
  }
}

// This project's payments, newest first: ?accountId= or ?reference= narrows it.
export async function GET(req: Request) {
  const auth = authorize(req);
  if ("response" in auth) return auth.response;
  const params = new URL(req.url).searchParams;
  const accountId = params.get("accountId") || undefined;
  if (accountId && !/^[0-9a-f-]{36}$/i.test(accountId)) return apiError("Bad accountId.", 400);
  const payments = await listPayments({ project: auth.project, accountId, reference: params.get("reference")?.slice(0, 200) || undefined, limit: Number(params.get("limit")) || 50 });
  return apiOk({ payments: payments.map(publicPayment) });
}
