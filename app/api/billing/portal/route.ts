import { billingError, billingRequest } from "@/lib/billing/stripe";

export async function POST(req: Request) {
  return billingRequest(req, async ({ stripe, account, origin }) => {
    if (!account?.provider_customer_id) return billingError("No billing account found.", 404);
    const session = await stripe.billingPortal.sessions.create({
      customer: account.provider_customer_id, return_url: origin + "/pricing",
    });
    return Response.json({ url: session.url });
  });
}
