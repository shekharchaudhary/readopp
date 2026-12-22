import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { supabaseAnonKey, supabaseUrl } from "./env";
import { isOwnerSession, verifiedSession } from "./owner";

export async function updateSession(request: NextRequest) {
  const path = request.nextUrl.pathname;
  let response = NextResponse.next();
  if (path !== "/login" && path !== "/auth/callback") {
    const client = createServerClient(supabaseUrl(), supabaseAnonKey(), {
      cookies: {
        getAll: () => request.cookies.getAll(),
        setAll(changes) {
          for (const { name, value } of changes) request.cookies.set(name, value);
          response = NextResponse.next({ request });
          for (const { name, value, options } of changes) response.cookies.set(name, value, options);
        },
      },
    });
    const claims = await verifiedSession(client);
    if (!isOwnerSession(claims)) {
      const denied = path.startsWith("/api/")
        ? NextResponse.json({ error: "Private workspace" }, { status: claims ? 403 : 401 })
        : NextResponse.redirect(new URL(claims ? "/login?reason=denied" : "/login", request.url));
      for (const cookie of response.cookies.getAll()) denied.cookies.set(cookie);
      response = denied;
    }
  }
  response.headers.set("Cache-Control", "private, no-store");
  response.headers.set("X-Robots-Tag", "noindex, nofollow");
  response.headers.set("Referrer-Policy", "no-referrer");
  response.headers.set("X-Frame-Options", "SAMEORIGIN");
  return response;
}
