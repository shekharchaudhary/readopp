import { NextResponse, type NextRequest } from "next/server";
import { getServerSupabase } from "@/lib/supabase/server";
import { isOwnerIdentity, isOwnerSession, verifiedSession } from "@/lib/supabase/owner";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const redirect = (path: string) => NextResponse.redirect(new URL(path, request.url));
  const code = request.nextUrl.searchParams.get("code");
  if (!code) return redirect("/login?reason=failed");

  const client = getServerSupabase();
  const { data, error } = await client.auth.exchangeCodeForSession(code);
  if (error) return redirect("/login?reason=failed");
  if (!isOwnerIdentity(data.user) || !isOwnerSession(await verifiedSession(client))) {
    await client.auth.signOut({ scope: "local" });
    return redirect("/login?reason=denied");
  }
  return redirect("/");
}
