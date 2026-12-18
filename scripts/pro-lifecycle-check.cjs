const { test } = require("node:test");
const assert = require("node:assert/strict");
const Stripe = require("stripe");
Object.assign(process.env, {
  READOPP_BILLING_ENABLED: "true",
  APP_BASE_URL: "https://readopp.com",
  STRIPE_MONTHLY_PRICE_ID: "price_month",
  STRIPE_YEARLY_PRICE_ID: "price_year",
  STRIPE_SECRET_KEY: "sk_test_simulated",
  STRIPE_WEBHOOK_SECRET: "whsec_simulated",
  NEXT_PUBLIC_SUPABASE_URL: "https://db.example.test",
  SUPABASE_SERVICE_ROLE_KEY: "test-service",
});
test("mock paid lifecycle", async (t) => {
  const account = {
    user_id: "reader",
    plan: "free",
    expires_at: null,
    provider_customer_id: null,
    provider_subscription_id: null,
    updated_at: "1",
  };
  let user = null,
    status = null;
  const price = {
    id: "price_year",
    active: true,
    unit_amount: 8988,
    currency: "usd",
    billing_scheme: "per_unit",
    recurring: { interval: "year", interval_count: 1, usage_type: "licensed" },
  };
  const calls = [];
  const stripe = new Stripe("sk_test_simulated");
  const fake = {
    webhooks: stripe.webhooks,
    prices: {
      retrieve: async (id) => {
        assert.equal(id, price.id);
        return price;
      },
    },
    customers: {
      create: async (params) => {
        assert.equal(params.metadata.readopp_user, "reader");
        return { id: "cus_readopp" };
      },
    },
    checkout: {
      sessions: {
        list: async () => ({ data: [] }),
        create: async (params) => {
          calls.push(params);
          return { url: "https://checkout.example.test/" };
        },
      },
    },
    subscriptions: {
      list: async ({ customer }) => {
        assert.equal(customer, "cus_readopp");
        return {
          data: status
            ? [
                {
                  id: "sub_test",
                  status,
                  items: {
                    data: [
                      {
                        price,
                        quantity: 1,
                        current_period_end:
                          Math.floor(Date.now() / 1000) + 3600,
                      },
                    ],
                  },
                },
              ]
            : [],
        };
      },
    },
    billingPortal: {
      sessions: {
        create: async (params) => {
          calls.push(params);
          return { url: "https://portal.example.test/" };
        },
      },
    },
  };
  t.mock.module(require.resolve("stripe"), {
    defaultExport: function () {
      return fake;
    },
  });
  t.mock.module("../lib/supabase/server.ts", {
    namedExports: {
      getCurrentSignedInUserId: async () => user,
      getAdminSupabase: () => ({
        from: (table) => {
          assert.equal(table, "user_entitlements");
          const query = {
            select() {
              return this;
            },
            eq(key, value) {
              assert.equal(account[key], value);
              return this;
            },
            is() {
              return this;
            },
            maybeSingle: async () => ({ data: { ...account } }),
            upsert: async () => ({ error: null }),
            update(data) {
              Object.assign(account, data);
              return this;
            },
          };
          return query;
        },
      }),
    },
  });
  const { POST: checkout } = require("../app/api/billing/checkout/route.ts");
  const { POST: portal } = require("../app/api/billing/portal/route.ts");
  const { POST: hook } = require("../app/api/billing/webhook/route.ts");
  const { pricingState } = require("../lib/billing/stripe.ts");
  assert.equal(
    require("../lib/billing/stripe.ts").stripeClient().prices === fake.prices,
    true,
  );
  const request = (origin = "https://readopp.com") =>
    new Request("https://readopp.com/api/billing/checkout", {
      method: "POST",
      headers: { origin },
      body: JSON.stringify({
        interval: "yearly",
        price: "untrusted",
        customer: "untrusted",
        userId: "untrusted",
      }),
    });
  assert.equal(await pricingState(), "guest");
  assert.equal((await checkout(request())).status, 401);
  assert.equal((await portal(request())).status, 401);
  user = "reader";
  assert.equal((await checkout(request("https://example.test"))).status, 403);
  assert.equal((await portal(request())).status, 404);
  assert.equal((await checkout(request())).status, 200);
  assert.equal(calls[0].customer, "cus_readopp");
  assert.equal(calls[0].client_reference_id, "reader");
  assert.equal(calls[0].line_items[0].price, "price_year");
  assert.equal(await pricingState(), "free");
  async function event(type) {
    const payload = JSON.stringify({
      type,
      data: { object: { customer: "cus_readopp" } },
    });
    const signature = stripe.webhooks.generateTestHeaderString({
      payload,
      secret: process.env.STRIPE_WEBHOOK_SECRET,
    });
    const response = await hook(
      new Request("https://readopp.com/api/billing/webhook", {
        method: "POST",
        headers: { "stripe-signature": signature },
        body: payload,
      }),
    );
    assert.equal(response.status, 200);
  }
  status = "active";
  await event("checkout.session.completed");
  assert.equal(await pricingState(), "pro");
  assert.equal((await checkout(request())).status, 409);
  assert.equal((await portal(request())).status, 200);
  assert.equal(calls[1].customer, "cus_readopp");
  status = "past_due";
  await event("invoice.payment_failed");
  assert.equal(await pricingState(), "manage");
  status = "active";
  await event("invoice.paid");
  assert.equal(await pricingState(), "pro");
  status = "canceled";
  await event("customer.subscription.deleted");
  await event("invoice.paid");
  assert.equal(await pricingState(), "free");
});
