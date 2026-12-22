import type { JwtPayload, SupabaseClient, User } from "@supabase/supabase-js";

// Only use claims verified by Supabase. A Google-linked account can also
// have non-OAuth sessions, so the profile provider alone isn't sufficient.
export function isOwnerSession(claims: JwtPayload | null | undefined) {
  const owner = process.env.READOPP_OWNER_ID;
  return Boolean(owner && claims?.sub === owner && !claims.is_anonymous &&
    claims.app_metadata?.provider === "google" &&
    claims.amr?.some(entry => (typeof entry === "string" ? entry : entry.method) === "oauth"));
}

export function isOwnerIdentity(user: User | null) {
  return Boolean(process.env.READOPP_OWNER_ID && user?.id === process.env.READOPP_OWNER_ID &&
    !user.is_anonymous && user.email_confirmed_at && user.email &&
    user.app_metadata.provider === "google" &&
    user.identities?.some(identity => identity.provider === "google" &&
      identity.identity_data?.email_verified === true &&
      identity.identity_data.email?.toLowerCase() === user.email?.toLowerCase()));
}

export async function verifiedSession(client: SupabaseClient) {
  try {
    const { data, error } = await client.auth.getClaims();
    if (!error) return data?.claims ?? null;
  } catch {
    // Missing configuration, invalid cookies and unavailable auth fail closed.
  }
  return null;
}
