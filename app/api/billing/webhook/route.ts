import type Stripe from "stripe";
import { reconcileCustomer, stripeClient } from "@/lib/billing/stripe";

export async function POST(req: Request) {
  const secret = process.env.STRIPE_WEBHOOK_SECRET;
  if (!secret || !process.env.STRIPE_SECRET_KEY || !process.env.STRIPE_MONTHLY_PRICE_ID ||
    !process.env.STRIPE_YEARLY_PRICE_ID) return new Response(null, { status: 503 });
  const stripe = stripeClient();
  let event: Stripe.Event;
  try {
    event = stripe.webhooks.constructEvent(await req.text(), req.headers.get("stripe-signature") ?? "", secret);
  } catch { return new Response(null, { status: 400 }); }
  switch (event.type) {
    case "customer.subscription.created":
    case "customer.subscription.updated":
    case "customer.subscription.deleted":
    case "customer.subscription.paused":
    case "customer.subscription.resumed":
    case "checkout.session.completed":
    case "invoice.paid":
    case "invoice.payment_failed": {
      const customer = event.data.object.customer;
      if (!customer) break;
      try { await reconcileCustomer(stripe, typeof customer === "string" ? customer : customer.id); }
      catch { return new Response(null, { status: 500 }); }
    }
  }
  return new Response(null, { status: 200 });
}
