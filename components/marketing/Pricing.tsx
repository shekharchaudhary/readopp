"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { signInWithGoogle } from "@/lib/supabase/auth";
import { annualSavings, discountPercent, dollars, PRO_PRICES, STORY_LIMITS, type Interval } from "@/lib/shared/plans";
import type { pricingState } from "@/lib/billing/stripe";

interface PricingProps {
  preview?: boolean;
  state?: Awaited<ReturnType<typeof pricingState>>;
  initial?: Interval;
  checkout?: string;
}

function Benefits({ lines, pro = false }: { lines: string[]; pro?: boolean }) {
  return <ul className="my-6 space-y-3 text-sm leading-6">
    {lines.map(line => <li key={line} className="flex items-start gap-3">
      <svg aria-hidden width="19" height="19" viewBox="0 0 20 20" className={"mt-0.5 shrink-0 " + (pro ? "text-[#cce68a]" : "text-sage-deep dark:text-[#b5d881]")}>
        <circle cx="10" cy="10" r="10" fill="currentColor" opacity=".15" />
        <path d="m6 10 2.5 2.5 5-5" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"/>
      </svg>{line}
    </li>)}
  </ul>;
}

export function Pricing({ state, preview, initial = "monthly", checkout }: PricingProps) {
  const [interval, chooseInterval] = useState(initial);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const router = useRouter();
  const yearly = interval === "yearly";
  const current = state === "pro" || state === "granted";
  const manage = state === "pro" || state === "manage";
  const pending = checkout === "returned" && (state === "free" || state === "manage");
  const path = "/pricing?interval=" + interval;
  const Title = state ? "h1" : "h2";
  const PlanName = state ? "h2" : "h3";
  const action = "flex min-h-12 w-full items-center justify-center gap-2 rounded-xl px-4 py-3 text-sm font-bold transition-colors ";
  const proAction = action + "bg-[#cce68a] text-[#20331c] hover:bg-[#ddf4a5] disabled:cursor-wait";
  const [exhausted, setExhausted] = useState(false);

  useEffect(() => {
    if (!pending) return;
    let attempts = 0;
    const timer = window.setInterval(() => {
      router.refresh();
      if (++attempts >= 6) {
        clearInterval(timer);
        setExhausted(true);
      }
    }, 2500);
    return () => clearInterval(timer);
  }, [pending, router]);

  async function subscribe() {
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      if (state === "guest") return await signInWithGoogle(path);
      const res = await fetch(manage ? "/api/billing/portal" : "/api/billing/checkout", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ interval }),
      });
      if (res.status === 401) return await signInWithGoogle(path);
      const data = await res.json();
      if (!res.ok || !data.url) {
        setError(data.error || "Couldn’t open billing. Try again.");
        setBusy(false);
        return;
      }
      window.location.assign(data.url);
    } catch {
      setError("Couldn’t connect. Please try again.");
      setBusy(false);
    }
  }

  return (
    <section id="pricing" aria-labelledby="plans-title" className="border-t border-paper-line bg-paper py-12 sm:py-16">
      <div className="mx-auto max-w-[920px] px-5 sm:px-8">
        <div className="text-center">
          <p className="mb-3 text-xs font-bold uppercase tracking-[.16em] text-sage-deep dark:text-[#b5d881]">Pricing</p>
          <Title id="plans-title" className="text-balance text-4xl font-bold leading-[1.06] tracking-[-.055em] text-ink sm:text-5xl">
            {current ? "You’re on Readopp Pro." : <>Start free. <span className="text-sage-deep dark:text-[#b5d881]">Publish more with Pro.</span></>}
          </Title>
          <p className="mx-auto mt-4 max-w-xl text-sm leading-6 text-ink-soft sm:text-base">
            {current ? "Your Pro features are active. Start your next story or review your plan." : "Turn your reading into visual stories. Upgrade for more stories, the full template library, and video exports."}
          </p>
          <div role="group" aria-label="Billing frequency" className="mt-6 inline-flex items-center rounded-full border border-paper-line bg-surface p-1 text-sm">
            {(["monthly", "yearly"] as const).map(value =>
              <button key={value} type="button" aria-pressed={interval === value} disabled={busy}
                className={"min-h-10 rounded-full px-3.5 font-semibold transition-colors sm:px-5 " + (interval === value ? "bg-ink text-paper" : "text-ink-soft hover:bg-paper-soft")}
                onClick={() => { chooseInterval(value); setError(""); }}>
                {value === "monthly" ? "Monthly" : <>Yearly <span className="ml-1 rounded-full bg-[#e1f1bc] px-2 py-1 text-[11px] font-bold text-[#33491d]">Save {discountPercent}%</span></>}
              </button>)}
          </div>
          {(preview || state === "preview") && <p role="status" className="mt-4 text-sm text-ink-soft">Pro subscriptions are coming soon. Try all templates and exports with your {STORY_LIMITS.free} free stories each month.</p>}
          {checkout === "cancelled" && !current && <p role="status" className="mt-4 text-sm text-ink-soft">Checkout closed. Your plan hasn’t changed.</p>}
          {pending && <p role="status" className="mt-4 text-sm text-ink-soft">{exhausted ? <>We’re still waiting for confirmation. <a className="underline" href={path + "&checkout=returned"}>Check again</a></> : "Checking your subscription…"}</p>}
        </div>

        <div className="mt-8 grid gap-5 sm:grid-cols-2">
          <article className="flex flex-col rounded-[26px] border border-paper-line bg-surface p-6 sm:p-8">
            <div className="flex items-center justify-between">
              <PlanName className="text-2xl font-bold tracking-tight">Free</PlanName>
              {state === "free" && <span className="text-xs font-semibold text-ink-soft">Current plan</span>}
            </div>
            <p className="mt-5 text-sm text-ink-soft"><strong className="text-5xl font-bold tracking-[-.055em] text-ink">$0</strong> / month</p>
            <p className="mt-2 border-b border-paper-line pb-5 text-sm text-ink-soft">No credit card needed</p>
            <Benefits lines={[`${STORY_LIMITS.free} stories each month`, "Social and diagram templates", "Edit text, colors, and layouts", "Export individual square PNGs"]} />
            <Link href="/#try" className={action + "mt-auto border border-paper-line bg-paper-soft text-ink hover:bg-paper-line"}>
              {current || state === "free" ? "Create a story" : "Start free"} <span aria-hidden>→</span>
            </Link>
          </article>

          <article className="relative isolate flex flex-col overflow-hidden rounded-[26px] border border-[#39482f] bg-[#1d2c20] p-6 text-white shadow-[0_22px_46px_-30px_#20331c80] sm:p-8">
            <svg viewBox="0 0 180 160" aria-hidden className="pointer-events-none absolute -right-6 -top-9 -z-10 w-44 text-[#cce68a] opacity-25" fill="none" stroke="currentColor">
              {[0,1,2,3,4,5,6,7].map(i => <rect key={i} x="52" y="25" width="105" height="123" rx="13" transform={`rotate(${i * 8} 156 145)`}/>)}
            </svg>
            <div className="flex items-center justify-between gap-2">
              <PlanName className="text-2xl font-bold tracking-tight">Readopp <span className="text-[#cce68a]">Pro</span></PlanName>
              {current && <span className="rounded-full bg-[#cce68a] px-2 py-1 text-xs font-semibold text-[#20331c]">Active</span>}
            </div>
            <div aria-live="polite" aria-atomic="true">
              <p className="mt-5 text-sm text-white/80"><strong className="text-5xl font-bold tracking-[-.055em] text-white">{dollars(PRO_PRICES[interval] / (yearly ? 12 : 1))}</strong> / month</p>
              <p className="mt-2 border-b border-white/20 pb-5 text-sm text-white/80">
                {yearly ? `${dollars(PRO_PRICES.yearly)} billed yearly · Save ${dollars(annualSavings)}` : "Billed monthly · Cancel anytime"}
              </p>
            </div>
            <Benefits pro lines={[`${STORY_LIMITS.pro} stories each month`, "Every template and color palette", "Full carousels and widescreen exports", "Vertical and square MP4 videos"]} />
            <div className="mt-auto">
              {!state ? <Link href={path} className={proAction}>Explore Pro <span aria-hidden>→</span></Link>
                : state === "preview" ? <Link href="/#try" className={proAction}>Try Pro templates <span aria-hidden>→</span></Link>
                : state === "granted" ? <Link href="/library" className={proAction}>Open library</Link>
                : state === "unavailable" ? <a href={path} className={proAction}>Retry plan lookup</a>
                : <button type="button" className={proAction} disabled={busy || (pending && !manage)} onClick={subscribe}>
                  {busy ? "Connecting…" : manage ? "Manage subscription" : pending ? "Checking subscription…" : state === "guest" ? "Sign in to upgrade" : "Upgrade to Pro"} <span aria-hidden>→</span>
                </button>}
              {error && <p className="mt-3 text-sm" role="alert">{error}</p>}
            </div>
          </article>
        </div>
        <p className="mt-6 text-center text-xs leading-5 text-ink-soft">Prices in USD. Story limits reset on the first of each month at 00:00 UTC.</p>
      </div>
    </section>
  );
}
