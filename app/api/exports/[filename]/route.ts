import { existsSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { NextResponse } from "next/server";
import { EXPORTS_DIR, SUPABASE_BUCKET, useSupabase } from "@/lib/export/storage";
import { getAdminSupabase, getCurrentUserId } from "@/lib/supabase/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const FILENAME_OK = /^[a-z0-9._-]+\.(png|mp4|pdf|zip)$/i;

const CONTENT_TYPES: Record<string, string> = {
  png: "image/png",
  mp4: "video/mp4",
  pdf: "application/pdf",
  zip: "application/zip",
};

export async function GET(
  _req: Request,
  { params }: { params: { filename: string } }
) {
  const owner = await getCurrentUserId();
  if (!owner) return new NextResponse("Unauthorized", { status: 401 });
  const name = params.filename;
  if (!FILENAME_OK.test(name)) {
    return new NextResponse("bad filename", { status: 400 });
  }
  if (useSupabase()) {
    // Avoid proxying large MP4/ZIP responses through a serverless function.
    const { data, error } = await getAdminSupabase().storage
      .from(SUPABASE_BUCKET).createSignedUrl(`${owner}/${name}`, 60);
    if (error || !data) return new NextResponse("Not found", { status: 404 });
    return NextResponse.redirect(data.signedUrl, {
      headers: { "Cache-Control": "private, no-store", "Referrer-Policy": "no-referrer" },
    });
  }
  const filePath = join(EXPORTS_DIR, name);
  if (!filePath.startsWith(EXPORTS_DIR)) {
    return new NextResponse("forbidden", { status: 403 });
  }
  if (!existsSync(filePath)) {
    return new NextResponse("not found", { status: 404 });
  }
  const ext = name.split(".").pop()?.toLowerCase() ?? "";
  const contentType = CONTENT_TYPES[ext] ?? "application/octet-stream";
  const buf = await readFile(filePath);
  return new NextResponse(buf, {
    status: 200,
    headers: {
      "Content-Type": contentType,
      "Cache-Control": "private, no-store",
      "Content-Disposition": `${ext === "zip" ? "attachment" : "inline"}; filename="${name}"`,
    },
  });
}
