import type { Metadata } from "next";
import "../landing.css";
import { Footer } from "@/components/marketing/Footer";
import { Nav } from "@/components/marketing/Nav";
import { Pricing } from "@/components/marketing/Pricing";
import { pricingState } from "@/lib/billing/stripe";
import { dollars, PRO_PRICES, STORY_LIMITS } from "@/lib/shared/plans";

export const metadata: Metadata = {
  title: "Pricing — Readopp",
  description: `Create ${STORY_LIMITS.free} free stories each month or ${STORY_LIMITS.pro} visual stories a month with Pro for ${dollars(PRO_PRICES.monthly)} monthly or ${dollars(PRO_PRICES.yearly)} yearly.`,
};

export default async function PricingPage({ searchParams }: { searchParams: { interval?: string; checkout?: string } }) {
  return (
    <div className="landing-page min-h-screen bg-paper text-ink">
      <Nav />
      <main>
        <Pricing state={await pricingState()} initial={searchParams.interval === "yearly" ? "yearly" : "monthly"} checkout={searchParams.checkout} />
      </main>
      <Footer />
    </div>
  );
}
