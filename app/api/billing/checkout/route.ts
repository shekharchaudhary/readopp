import { billingError, billingRequest, customerFor, hasPro, priceId, priceMatches } from "@/lib/billing/stripe";

export async function POST(req: Request) {
  const interval = (await req.json().catch(() => null))?.interval;
  if (interval !== "monthly" && interval !== "yearly") return billingError("Choose monthly or yearly billing.", 400);
  return billingRequest(req, async ({ stripe, userId, account, origin }) => {
    const alreadySubscribed = () => billingError("You already have a subscription. Refresh to manage your plan.", 409);
    if (hasPro(account) || account?.provider_subscription_id) return alreadySubscribed();
    const price = await stripe.prices.retrieve(priceId(interval));
    if (!price.active || !priceMatches(price, interval)) return billingError("This price is currently unavailable.", 503);
    const customer = account?.provider_customer_id ?? await customerFor(stripe, userId);
    const open = await stripe.checkout.sessions.list({ customer, status: "open", limit: 10 });
    const existing = await stripe.subscriptions.list({ customer, status: "all", limit: 100 });
    if (existing.data.some(s => !["canceled", "incomplete_expired"].includes(s.status))) return alreadySubscribed();
    let replaced = "";
    for (const session of open.data) {
      if (session.mode !== "subscription" || session.client_reference_id !== userId) continue;
      if (session.metadata?.price === price.id && session.url) return Response.json({ url: session.url });
      await stripe.checkout.sessions.expire(session.id);
      replaced = session.id;
    }
    const session = await stripe.checkout.sessions.create({
      mode: "subscription", customer, client_reference_id: userId,
      metadata: { price: price.id },
      line_items: [{ price: price.id, quantity: 1 }],
      success_url: origin + "/pricing?checkout=returned&interval=" + interval,
      cancel_url: origin + "/pricing?checkout=cancelled&interval=" + interval,
    }, { idempotencyKey: "readopp-checkout-" + customer + "-" + replaced + "-" + Math.floor(Date.now() / 30000) });
    if (!session.url) throw new Error("Checkout unavailable");
    return Response.json({ url: session.url });
  });
}
