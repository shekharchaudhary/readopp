import { NextResponse, type NextRequest } from "next/server";
import { updateSession } from "@/lib/supabase/middleware";
import { LOCAL_MODE } from "@/lib/localMode";

export async function middleware(request: NextRequest) {
  const path = request.nextUrl.pathname;
  if (/^\/(pricing|api\/(auth|analytics|billing|entitlements|quota|explainers\/samples))(\/|$)/i.test(path)) {
    return new NextResponse("Not found", { status: 404 });
  }
  if (!LOCAL_MODE) return updateSession(request);

  const host = request.headers.get("host");
  const origin = request.headers.get("origin");
  const site = request.headers.get("sec-fetch-site");
  if (!host || !/^(127\.0\.0\.1|localhost)(:\d+)?$/.test(host) ||
      (origin && origin !== "http://" + host) || site === "cross-site") {
    return new NextResponse("Local requests only", { status: 403 });
  }
  if (/^\/(login|auth)(\/|$)/i.test(path)) {
    return new NextResponse("Not found", { status: 404 });
  }
  const response = NextResponse.next();
  response.headers.set("X-Frame-Options", "SAMEORIGIN");
  response.headers.set("Referrer-Policy", "no-referrer");
  return response;
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|posters/).*)"],
};
