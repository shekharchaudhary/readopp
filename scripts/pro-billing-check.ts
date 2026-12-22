import assert from "node:assert/strict";
import { test } from "node:test";
import Stripe from "stripe";
import { hasPro, priceMatches, subscriptionState } from "../lib/billing/stripe";
import {
  annualSavings,
  dollars,
  discountPercent,
  PRO_PRICES,
  STORY_LIMITS,
} from "../lib/shared/plans";
import { monthStart, monthlyUsage } from "../lib/quota";
import { POST as webhook } from "../app/api/billing/webhook/route";
import { POST as checkout } from "../app/api/billing/checkout/route";

process.env.STRIPE_MONTHLY_PRICE_ID = "price_month";
process.env.STRIPE_YEARLY_PRICE_ID = "price_year";
process.env.STRIPE_WEBHOOK_SECRET = "whsec_example";
process.env.STRIPE_SECRET_KEY = "sk_test_example";

const price = {
  id: "price_month",
  unit_amount: 999,
  currency: "usd",
  billing_scheme: "per_unit",
  recurring: { interval: "month", interval_count: 1, usage_type: "licensed" },
} as Stripe.Price;

const sub = (status: Stripe.Subscription.Status, itemPrice = price) =>
  ({
    id: "sub_example",
    status,
    items: {
      data: [{ price: itemPrice, quantity: 1, current_period_end: 1800000000 }],
    },
  }) as Stripe.Subscription;

test("Free gets two stories a month and Pro gets sixty", () => {
  assert.deepEqual(STORY_LIMITS, { free: 2, pro: 60 });
  for (const anonymous of [true, false]) {
    assert.equal(monthlyUsage("free", anonymous, 0).remaining, 2);
    assert.equal(monthlyUsage("free", anonymous, 1).remaining, 1);
    assert.equal(monthlyUsage("free", anonymous, 2).blocked, true);
  }
  assert.equal(monthlyUsage("pro", false, 59).remaining, 1);
  assert.equal(monthlyUsage("pro", false, 60).blocked, true);
});

test("Monthly and yearly pricing matches the Stripe amount, currency and frequency", () => {
  assert.equal(dollars(PRO_PRICES.monthly), "$9.99");
  assert.equal(dollars(PRO_PRICES.yearly / 12), "$7.49");
  assert.equal(dollars(annualSavings), "$30.00");
  assert.equal(discountPercent, 25);
  assert.equal(priceMatches(price, "monthly"), true);
  assert.equal(
    priceMatches(
      {
        ...price,
        id: "price_year",
        unit_amount: 8988,
        recurring: { ...price.recurring!, interval: "year" },
      },
      "yearly",
    ),
    true,
  );
  for (const mismatch of [
    { id: "other" },
    { currency: "eur" },
    { unit_amount: 998 },
    { recurring: null },
  ]) {
    assert.equal(priceMatches({ ...price, ...mismatch }, "monthly"), false);
  }
});

test("Only qualifying subscriptions grant access, including until scheduled cancellation", () => {
  const now = 1700000000000;
  const active = { ...sub("active"), cancel_at_period_end: true };
  assert.equal(subscriptionState([active], now).plan, "pro");
  assert.equal(subscriptionState([active], 1800000000000).plan, "free");
  for (const status of [
    "incomplete",
    "incomplete_expired",
    "unpaid",
    "past_due",
    "paused",
    "canceled",
  ] as const) {
    assert.equal(subscriptionState([sub(status)], now).plan, "free");
  }
  assert.equal(
    subscriptionState([sub("active", { ...price, id: "other" })], now).plan,
    "free",
  );
  assert.equal(subscriptionState([sub("canceled"), active], now).plan, "pro");
  assert.equal(
    subscriptionState([sub("canceled")], now).provider_subscription_id,
    null,
  );
  assert.equal(hasPro({ plan: "pro", expires_at: "2001-01-01" }), false);
  assert.equal(hasPro(null), false);
  assert.equal(
    monthStart(new Date("2026-12-31T23:30:00-02:00")),
    "2027-01-01T00:00:00.000Z",
  );
});

test("Checkout rejects arbitrary prices and unavailable or cross-origin requests", async () => {
  const request = (payload: object) =>
    new Request("https://readopp.com/api/billing/checkout", {
      method: "POST",
      body: JSON.stringify(payload),
      headers: { origin: "https://example.org" },
    });
  assert.equal((await checkout(request({ price: "price_other" }))).status, 400);
  assert.ok(
    [403, 503].includes(
      (await checkout(request({ interval: "monthly" }))).status,
    ),
  );
});

test("Webhook accepts signed payloads and rejects tampering", async () => {
  const payload = JSON.stringify({
    type: "unhandled.event",
    data: { object: {} },
  });
  const signature = new Stripe(
    "sk_test_example",
  ).webhooks.generateTestHeaderString({
    payload,
    secret: process.env.STRIPE_WEBHOOK_SECRET!,
  });
  const send = (body: string) =>
    webhook(
      new Request("https://readopp.com/api/billing/webhook", {
        method: "POST",
        body,
        headers: { "stripe-signature": signature },
      }),
    );
  assert.equal((await send(payload)).status, 200);
  assert.equal((await send(payload + " ")).status, 400);
});
