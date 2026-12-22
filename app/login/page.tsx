"use client";

import { useState } from "react";
import { GoogleLogo } from "@/components/GoogleLogo";
import { signInWithGoogle } from "@/lib/supabase/auth";

export default function Login({ searchParams }: { searchParams: { reason?: string } }) {
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);

  async function login() {
    setBusy(true);
    try {
      await signInWithGoogle();
    } catch {
      setBusy(false);
      setFailed(true);
    }
  }

  return (
    <main className="grid min-h-screen place-items-center px-5 py-12">
      <section className="w-full max-w-md rounded-3xl border border-paper-line bg-surface p-8 shadow-sm sm:p-10">
        <div className="flex items-center gap-3 text-xl font-bold tracking-tight">
          <span aria-hidden className="grid h-9 w-9 -rotate-6 place-items-center rounded-xl bg-[#cce68a] text-base text-[#313b21]">R</span>
          Readopp
        </div>
        <h1 className="mt-10 text-3xl font-semibold tracking-tight">Your private workspace</h1>
        <p className="mt-3 text-sm leading-6 text-ink-soft">Sign in with the owner’s Google account to create stories and open your library.</p>
        <button onClick={login} disabled={busy} className="mt-8 flex min-h-12 w-full items-center justify-center gap-3 rounded-xl border border-paper-line bg-white px-4 py-3 text-sm font-semibold text-[#202124] transition hover:shadow-md disabled:opacity-60">
          <GoogleLogo size={19} />
          {busy ? "Opening Google…" : "Continue with Google"}
        </button>
        {(failed || searchParams.reason) && (
          <p role="alert" className="mt-4 text-sm text-ink-soft">
            {!failed && searchParams.reason === "denied"
              ? "That account doesn’t have access. Choose the owner’s Google account."
              : "Sign-in didn’t finish. Please try again."}
          </p>
        )}
      </section>
    </main>
  );
}
