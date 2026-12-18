import { quotaFor } from "@/lib/quota";
import { getOrCreateUser } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const { userId, isAnonymous } = await getOrCreateUser();
    return Response.json(await quotaFor(userId, isAnonymous));
  } catch {
    return Response.json({ error: "Usage is currently unavailable." }, { status: 503 });
  }
}
