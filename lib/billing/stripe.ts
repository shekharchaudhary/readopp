import Stripe from "stripe";
import { PRO_PRICES, type Interval } from "@/lib/shared/plans";
import { getAdminSupabase, getCurrentSignedInUserId } from "@/lib/supabase/server";
import { PRO_FEATURES_ENABLED } from "@/lib/featureFlags";

export function stripeClient() {
  return new Stripe(process.env.STRIPE_SECRET_KEY!, { maxNetworkRetries: 2 });
}

export function priceId(interval: Interval) {
  return interval === "monthly" ? process.env.STRIPE_MONTHLY_PRICE_ID! : process.env.STRIPE_YEARLY_PRICE_ID!;
}

// Never let the amount shown in Readopp diverge from the item in Checkout.
export function priceMatches(price: Stripe.Price, interval: Interval) {
  return price.id === priceId(interval) && price.currency === "usd" &&
    price.unit_amount === PRO_PRICES[interval] && price.billing_scheme === "per_unit" &&
    price.recurring?.interval === (interval === "monthly" ? "month" : "year") &&
    price.recurring.interval_count === 1 && price.recurring.usage_type === "licensed";
}

type Account = {
  user_id: string;
  provider_customer_id: string | null;
  provider_subscription_id: string | null;
  plan: "pro" | "free";
  expires_at: string | null;
  updated_at: string;
};

async function accountBy(key: "user_id" | "provider_customer_id", id: string): Promise<Account | null> {
  const { data, error } = await getAdminSupabase().from("user_entitlements")
    .select("user_id,provider_customer_id,provider_subscription_id,plan,expires_at,updated_at")
    .eq(key, id).maybeSingle();
  if (error) throw new Error("Could not read billing account");
  return data;
}

export function hasPro(account: Pick<Account, "plan" | "expires_at"> | null) {
  return account?.plan === "pro" && (!account.expires_at || Date.parse(account.expires_at) > Date.now());
}

export async function pricingState() {
  if (!PRO_FEATURES_ENABLED) return "preview";
  const userId = await getCurrentSignedInUserId();
  if (!userId) return "guest";
  try {
    const account = await accountBy("user_id", userId);
    if (hasPro(account)) return account?.provider_customer_id ? "pro" : "granted";
    return account?.provider_subscription_id ? "manage" : "free";
  } catch { return "unavailable"; }
}

export const billingError = (error: string, status: number) => Response.json({ error }, { status });

export async function billingRequest(req: Request, action: (params: {
  stripe: Stripe; userId: string; account: Account | null; origin: string;
}) => Promise<Response>) {
  if (!PRO_FEATURES_ENABLED) return billingError("Subscriptions are not open yet.", 503);
  try {
    const origin = new URL(process.env.APP_BASE_URL!).origin;
    if (req.headers.get("origin") !== origin) return billingError("Please use Readopp to manage billing.", 403);
    const userId = await getCurrentSignedInUserId();
    if (!userId) return billingError("Sign in to manage your plan.", 401);
    return await action({ stripe: stripeClient(), userId, account: await accountBy("user_id", userId), origin });
  } catch {
    return billingError("Billing is temporarily unavailable. Please try again.", 503);
  }
}

// Bind the customer to the authenticated account before starting checkout.
// Concurrent visits must reuse the same Stripe customer.
export async function customerFor(stripe: Stripe, userId: string) {
  const customer = await stripe.customers.create({ metadata: { readopp_user: userId } },
    { idempotencyKey: "readopp-customer-" + userId });
  const db = getAdminSupabase();
  const { error } = await db.from("user_entitlements").upsert({ user_id: userId } as never,
    { onConflict: "user_id", ignoreDuplicates: true });
  if (error) throw error;
  const result = await db.from("user_entitlements").update({ provider_customer_id: customer.id } as never)
    .eq("user_id", userId).is("provider_customer_id", null);
  if (result.error) throw result.error;
  const id = (await accountBy("user_id", userId))?.provider_customer_id;
  if (!id) throw new Error("Customer missing");
  return id;
}

export function subscriptionState(subscriptions: Stripe.Subscription[], now = Date.now()) {
  let pending: string | null = null;
  for (const sub of subscriptions) {
    const item = sub.items.data[0];
    if (!item || sub.items.data.length !== 1 || item.quantity !== 1 ||
      !([ "monthly", "yearly" ] as const).some(interval => priceMatches(item.price, interval))) continue;
    if (sub.status === "canceled" || sub.status === "incomplete_expired") continue;
    if ((sub.status === "active" || sub.status === "trialing") && item.current_period_end * 1000 > now) {
      return { plan: "pro", provider_subscription_id: sub.id, expires_at: new Date(item.current_period_end * 1000).toISOString() };
    }
    pending = sub.id;
  }
  return { plan: "free", provider_subscription_id: pending, expires_at: null };
}

// Stripe may deliver events out of order. Reconcile the current subscriptions
// instead of trusting a checkout redirect or an old event payload.
export async function reconcileCustomer(stripe: Stripe, customer: string) {
  const account = await accountBy("provider_customer_id", customer);
  if (!account) return;
  const subscriptions = await stripe.subscriptions.list({ customer, status: "all", limit: 100 });
  const state = subscriptionState(subscriptions.data);
  const { error, data } = await getAdminSupabase().from("user_entitlements")
    .update(state as never).eq("user_id", account.user_id).eq("provider_customer_id", customer)
    .eq("updated_at", account.updated_at).select("user_id").maybeSingle();
  if (error || !data) throw new Error("Retry subscription reconciliation");
}
