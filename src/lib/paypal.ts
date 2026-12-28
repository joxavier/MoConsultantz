// PayPal REST API (server side): one-off orders for paid bookings and
// subscriptions for MoPass. Uses the site's existing live PayPal app (the
// client ID the Prima Spaces page already uses) plus PAYPAL_CLIENT_SECRET.
// PAYPAL_ENV=sandbox switches to PayPal's sandbox for testing.

export const PAYPAL_CLIENT_ID =
  process.env.NEXT_PUBLIC_PAYPAL_CLIENT_ID || "AUmrec41fT7NU0x2DVe5CaVUb1b2pVyofvNlYV9uWvrvxScPM9qgR-GCMffNLDe5wHU9vdT6x1vdfB_a";

const apiBase = () => (process.env.PAYPAL_ENV === "sandbox" ? "https://api-m.sandbox.paypal.com" : "https://api-m.paypal.com");

export const isPayPalConfigured = () => Boolean(process.env.PAYPAL_CLIENT_SECRET);

let token: { value: string; expires: number } | null = null;

async function accessToken() {
  if (token && token.expires > Date.now()) return token.value;
  const secret = process.env.PAYPAL_CLIENT_SECRET;
  if (!secret) throw new Error("PAYPAL_CLIENT_SECRET is not set");
  const response = await fetch(`${apiBase()}/v1/oauth2/token`, {
    method: "POST",
    headers: { Authorization: `Basic ${Buffer.from(`${PAYPAL_CLIENT_ID}:${secret}`).toString("base64")}`, "Content-Type": "application/x-www-form-urlencoded" },
    body: "grant_type=client_credentials",
  });
  if (!response.ok) throw new Error(`PayPal auth failed (${response.status})`);
  const data = await response.json();
  token = { value: data.access_token, expires: Date.now() + (Number(data.expires_in) - 60) * 1000 };
  return token.value;
}

export async function paypal(path: string, init: { method?: string; body?: unknown } = {}) {
  const response = await fetch(`${apiBase()}${path}`, {
    method: init.method || "GET",
    headers: { Authorization: `Bearer ${await accessToken()}`, "Content-Type": "application/json", Prefer: "return=representation" },
    body: init.body ? JSON.stringify(init.body) : undefined,
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(`PayPal ${path} failed (${response.status}): ${data?.message || data?.name || ""}`);
  return data;
}

const usd = (amount: number) => amount.toFixed(2);

// ---------- one-off orders (bookings) ----------

export async function createOrder(order: { amountUsd: number; description: string; customId: string }) {
  const data = await paypal("/v2/checkout/orders", {
    method: "POST",
    body: {
      intent: "CAPTURE",
      purchase_units: [{ custom_id: order.customId, description: order.description.slice(0, 127), amount: { currency_code: "USD", value: usd(order.amountUsd) } }],
      application_context: { shipping_preference: "NO_SHIPPING", brand_name: "MoDevz" },
    },
  });
  return data.id as string;
}

// A checkout for the platform: any amount in USD or CAD, sent back to Mo's
// return route (which captures it) or the project's cancel page.
export async function createCheckoutOrder(order: { amountCents: number; currency: string; description: string; customId: string; brand: string; returnUrl: string; cancelUrl: string }) {
  const data = await paypal("/v2/checkout/orders", {
    method: "POST",
    body: {
      intent: "CAPTURE",
      purchase_units: [
        { custom_id: order.customId, description: order.description.slice(0, 127), amount: { currency_code: order.currency.toUpperCase(), value: (order.amountCents / 100).toFixed(2) } },
      ],
      payment_source: {
        paypal: {
          experience_context: {
            brand_name: order.brand.slice(0, 127),
            shipping_preference: "NO_SHIPPING",
            user_action: "PAY_NOW",
            return_url: order.returnUrl,
            cancel_url: order.cancelUrl,
          },
        },
      },
    },
  });
  const approveUrl = (data.links as { rel: string; href: string }[] | undefined)?.find((link) => link.rel === "payer-action" || link.rel === "approve")?.href;
  if (!approveUrl) throw new Error("PayPal didn't return an approval link");
  return { id: data.id as string, approveUrl };
}

// Checks that a webhook really came from PayPal (PAYPAL_WEBHOOK_ID is the id
// of the webhook in the PayPal app's settings).
export async function verifyWebhook(headers: Headers, event: unknown) {
  const webhookId = process.env.PAYPAL_WEBHOOK_ID;
  if (!webhookId) return false;
  const data = await paypal("/v1/notifications/verify-webhook-signature", {
    method: "POST",
    body: {
      auth_algo: headers.get("paypal-auth-algo"),
      cert_url: headers.get("paypal-cert-url"),
      transmission_id: headers.get("paypal-transmission-id"),
      transmission_sig: headers.get("paypal-transmission-sig"),
      transmission_time: headers.get("paypal-transmission-time"),
      webhook_id: webhookId,
      webhook_event: event,
    },
  });
  return data.verification_status === "SUCCESS";
}

// Captures an approved order; returns what was actually paid.
// Safe to call twice: an order that's already captured is read back instead.
export async function captureOrder(orderId: string) {
  const path = `/v2/checkout/orders/${encodeURIComponent(orderId)}`;
  let data;
  try {
    data = await paypal(`${path}/capture`, { method: "POST", body: {} });
  } catch (error) {
    data = await paypal(path);
    if (data.status !== "COMPLETED") throw error;
  }
  const unit = data.purchase_units?.[0];
  const capture = unit?.payments?.captures?.[0];
  return {
    completed: data.status === "COMPLETED" && capture?.status === "COMPLETED",
    customId: (unit?.custom_id ?? capture?.custom_id ?? "") as string,
    amountUsd: Number(capture?.amount?.value || 0),
    currency: capture?.amount?.currency_code as string,
    captureId: (capture?.id || "") as string,
    email: (data.payer?.email_address || "") as string,
  };
}

// ---------- subscriptions (MoPass) ----------

// PayPal's longest billing intervals.
export const PAYPAL_MAX_COUNT: Record<string, number> = { day: 365, week: 52, month: 12, year: 1 };

let productId: string | null = process.env.PAYPAL_MOPASS_PRODUCT_ID || null;

async function mopassProduct() {
  if (productId) return productId;
  const data = await paypal("/v1/catalogs/products", {
    method: "POST",
    body: { name: "MoPass", description: "Recurring MoCoin buys with MoDevz", type: "SERVICE", category: "SOFTWARE" },
  });
  productId = data.id as string;
  return productId;
}

// A plan for one customer's amount and period (PayPal prices live on plans).
export async function createSubscriptionPlan(plan: { name: string; amountUsd: number; interval: "day" | "week" | "month" | "year"; count: number }) {
  const data = await paypal("/v1/billing/plans", {
    method: "POST",
    body: {
      product_id: await mopassProduct(),
      name: plan.name.slice(0, 127),
      billing_cycles: [
        {
          frequency: { interval_unit: plan.interval.toUpperCase(), interval_count: plan.count },
          tenure_type: "REGULAR",
          sequence: 1,
          total_cycles: 0,
          pricing_scheme: { fixed_price: { value: usd(plan.amountUsd), currency_code: "USD" } },
        },
      ],
      payment_preferences: { auto_bill_outstanding: true, payment_failure_threshold: 2 },
    },
  });
  return data.id as string;
}

export async function getSubscription(id: string) {
  const data = await paypal(`/v1/billing/subscriptions/${encodeURIComponent(id)}`);
  return {
    status: data.status as string,
    planId: data.plan_id as string,
    customId: (data.custom_id || "") as string,
    email: (data.subscriber?.email_address || "") as string,
  };
}
