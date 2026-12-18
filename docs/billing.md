# Readopp Pro

The homepage and `/pricing` show Free and Pro. The preview includes Pro designs and exports. Monthly story limits apply independently of the billing switch. Prices and limits live in `lib/shared/plans.ts`. Pro costs USD 9.99 monthly or USD 89.88 annually. The yearly price works out to USD 7.49 per month.

## Enable in a test environment first

1. Apply the Supabase migrations through `0015_pro_billing.sql`, including `0011_entitlements.sql`. Verify the service role can query both tables and that users can only read their own entitlements.
2. Create a Readopp Pro product with two recurring, fixed, per-unit USD prices in a Stripe sandbox. Set the monthly price to 999 cents and the annual price to 8988 cents. Enable the [customer portal](https://docs.stripe.com/customer-management/integrate-customer-portal) for invoice history, payment updates, and cancellation at period end.
3. Set the server environment variables listed in `.env.local.example`. Use the exact site origin for `APP_BASE_URL`, such as `http://localhost:3218` for the local preview or `https://readopp.com` for production. Add that site's `/auth/callback` URL to the Supabase redirect allowlist. Keep test and live keys, price IDs, and Supabase environments separate.
4. Configure a [signed Stripe webhook](https://docs.stripe.com/webhooks) at `/api/billing/webhook` and set `STRIPE_WEBHOOK_SECRET` from that endpoint. Subscribe to `checkout.session.completed`, `customer.subscription.created`, `customer.subscription.updated`, `customer.subscription.deleted`, `customer.subscription.paused`, `customer.subscription.resumed`, `invoice.paid`, and `invoice.payment_failed`. For local development use `stripe listen --forward-to localhost:3218/api/billing/webhook` and its signing secret.
5. Set `READOPP_BILLING_ENABLED=true` and rebuild. Check the price summary at both intervals. Sign in and test subscription creation and cancellation, payment failures, webhook redelivery, renewal, and portal access. Verify that a checkout redirect alone cannot unlock a plan. Repeat configuration with the live account only when ready to accept payments.

## Usage and access

Free accounts and anonymous sessions get 2 stories per UTC calendar month. Pro accounts get 60 per month on either payment schedule. A new job reserves a slot immediately, including while its brief awaits approval. A failure releases the slot. Reusing cached results, changing templates, and deleting library entries do not change usage. Earlier jobs without a usage marker are exempt. Signing in with a verified draft claim transfers the guest’s usage to the account. The database trigger prevents concurrent submissions from taking the last slot twice.

A signed webhook reconciles Stripe's current subscription data for the customer linked to the signed-in user. Active or trialing subscriptions with the expected price and an unexpired period unlock Pro. End-of-period cancellation preserves access through that period. Past-due or paused accounts can use the portal to resolve billing. Disabling the billing switch after launch does not cancel any subscriptions in Stripe.

## Checks

Run `node --import tsx --test scripts/pro-billing-check.ts`, `npm run typecheck`, and (on Node 24) `node --experimental-test-module-mocks --import tsx --test scripts/pro-lifecycle-check.cjs`. The last command simulates checkout, billing portal access, payment failure, recovery, and cancellation with local fixtures. With the site at `http://127.0.0.1:3218`, run `node scripts/pricing-flow.mjs` to test pricing, mobile navigation, and theme switching. Set `TEST_BASE_URL` for another local port.
