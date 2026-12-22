import { isOwnerSession, verifiedSession } from "./owner";
import { LOCAL_MODE, LOCAL_OWNER } from "../localMode";
import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { supabaseAnonKey, supabaseServiceRoleKey, supabaseUrl } from "./env";
import { createClient } from "@supabase/supabase-js";

/**
 * Per-request Supabase client bound to the user's auth cookie. Use this from
 * Server Components, route handlers, and Server Actions — it lets RLS enforce
 * "user owns row" automatically because every query carries the session.
 *
 * Read-only contexts (Server Components) can't set cookies. We swallow the
 * write error there; the user's session is still readable.
 */
export function getServerSupabase() {
  if (LOCAL_MODE) throw new Error("Cloud access is disabled in personal mode.");
  const cookieStore = cookies();
  return createServerClient(supabaseUrl(), supabaseAnonKey(), {
    cookies: {
      getAll: () => cookieStore.getAll(),
      setAll(changes) {
        try {
          for (const { name, value, options } of changes) cookieStore.set(name, value, options);
        } catch {
          // Server Component — cookie writes deferred to middleware.
        }
      },
    },
  });
}

/**
 * Admin client that bypasses RLS. Use only in trusted server-side code paths
 * where ownership is enforced manually, never from the browser.
 */
let _admin: ReturnType<typeof createClient> | null = null;
export function getAdminSupabase() {
  if (LOCAL_MODE) throw new Error("Cloud access is disabled in personal mode.");
  if (_admin) return _admin;
  _admin = createClient(supabaseUrl(), supabaseServiceRoleKey(), {
    auth: { persistSession: false, autoRefreshToken: false },
    global: {
      // Next patches the global fetch in route handlers to cache GET responses.
      // Supabase-js issues its REST reads through that fetch, so without this a
      // job-status poll would keep returning the FIRST cached row — e.g. a job
      // stuck at "comprehending" long after it actually completed. Force every
      // admin query uncached; job/explainer rows must always read live.
      fetch: (input, init) => fetch(input, { ...init, cache: "no-store" }),
    },
  });
  return _admin;
}

export interface ResolvedUser {
  userId: string;
  isAnonymous: boolean;
}

export async function getCurrentUserId(): Promise<string | null> {
  if (LOCAL_MODE) return LOCAL_OWNER;
  const claims = await verifiedSession(getServerSupabase());
  return claims && isOwnerSession(claims) ? claims.sub : null;
}

export const getCurrentSignedInUserId = getCurrentUserId;

export async function getOrCreateUser(): Promise<ResolvedUser> {
  const userId = await getCurrentUserId();
  if (!userId) throw new Error("Owner sign-in required.");
  return { userId, isAnonymous: false };
}

export async function getOrCreateUserId(): Promise<string> {
  return (await getOrCreateUser()).userId;
}
