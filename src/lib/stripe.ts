import Stripe from "stripe";

// Server-side Stripe client. Needs STRIPE_SECRET_KEY (a secret key, sk_live_…
// or a restricted key with Checkout Sessions write access). Never import this
// from a client component.
let client: Stripe | null = null;

export const isStripeConfigured = () => Boolean(process.env.STRIPE_SECRET_KEY);

export function getStripe() {
  if (!process.env.STRIPE_SECRET_KEY) throw new Error("STRIPE_SECRET_KEY is not set");
  client ??= new Stripe(process.env.STRIPE_SECRET_KEY);
  return client;
}
