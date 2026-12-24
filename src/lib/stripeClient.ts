'use client';

// The /pure build doesn't fetch Stripe.js until loadStripe is called.
import { loadStripe } from '@stripe/stripe-js/pure';

// Browser-side Stripe.js, shared by MoPass and paid bookings.
export const STRIPE_PUBLISHABLE_KEY =
  process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY ||
  'pk_live_51MhzlfD06hPxM9TKX3bZ25Op6Wv6xxKQFROtQx3BiJei2e1Ijw2g2nXWBppVkikTf72gjZXJe5qL9LlElTreOHnS003DwnnGIL';

// Loaded on first use (when a payment starts), not on every page view.
let stripePromise: ReturnType<typeof loadStripe> | null = null;
export const getStripeJs = () => (stripePromise ??= loadStripe(STRIPE_PUBLISHABLE_KEY));
