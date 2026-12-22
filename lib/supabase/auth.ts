"use client";

import { getBrowserSupabase } from "./client";

export async function signInWithGoogle(): Promise<void> {
  const { error } = await getBrowserSupabase().auth.signInWithOAuth({
    provider: "google",
    options: {
      redirectTo: window.location.origin + "/auth/callback",
      queryParams: { prompt: "select_account" },
    },
  });
  if (error) throw error;
}

export async function signOut(): Promise<void> {
  const { error } = await getBrowserSupabase().auth.signOut({ scope: "local" });
  if (error) throw error;
  window.location.replace("/login");
}
