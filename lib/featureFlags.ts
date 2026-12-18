// Server-only. This switch controls paid checkout and premium designs/exports.
// Monthly story allowances apply independently of Stripe.
export const PRO_FEATURES_ENABLED = process.env.READOPP_BILLING_ENABLED === "true" &&
  !!process.env.STRIPE_SECRET_KEY && !!process.env.STRIPE_WEBHOOK_SECRET &&
  !!process.env.STRIPE_MONTHLY_PRICE_ID && !!process.env.STRIPE_YEARLY_PRICE_ID &&
  process.env.STRIPE_MONTHLY_PRICE_ID !== process.env.STRIPE_YEARLY_PRICE_ID &&
  !!process.env.APP_BASE_URL;
