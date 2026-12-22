import { NextResponse } from "next/server";
import { waitUntil } from "@vercel/functions";
import { designCacheKey } from "@/lib/shared/socialTemplates";
import { CreateJobRequestSchema } from "@/lib/shared/schemas";
import { findCachedExplainer, cacheKeyFor, completeJob } from "@/lib/store";
import { enqueueJob } from "@/lib/pipeline/runner";
import "@/lib/pipeline/registerRunner";
import { isApiKeyConfigured } from "@/lib/anthropic";
import { getCurrentUserId } from "@/lib/supabase/server";
import { startStoryJob } from "@/lib/startStoryJob";
import { trackProductEvent } from "@/lib/analytics";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  const userId = await getCurrentUserId();
  if (!userId) return NextResponse.json({ error: "Owner sign-in required." }, { status: 401 });

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json(
      { error: "Body must be valid JSON." },
      { status: 400 }
    );
  }

  const parsed = CreateJobRequestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid request." },
      { status: 400 }
    );
  }

  if (!isApiKeyConfigured()) {
    return NextResponse.json(
      {
        error:
          "Server is missing ANTHROPIC_API_KEY. Add it to .env.local and restart.",
      },
      { status: 500 }
    );
  }

  const { url, audienceLevel, style, publishingGoal, voiceProfileId, socialTemplate } = parsed.data;

  const key = designCacheKey(cacheKeyFor(url, audienceLevel, style, publishingGoal, voiceProfileId), socialTemplate);
  const cached = await findCachedExplainer(userId, key, socialTemplate);

  const job = await startStoryJob({ url, audienceLevel, style, publishingGoal, voiceProfileId, userId, socialTemplate, cacheKey: key });
  if (job instanceof Response) return job;
  void trackProductEvent({ userId, name: "job_started", properties: { audienceLevel, style, publishingGoal, cached: Boolean(cached), sourceType: "url" } });

  if (cached) {
    await completeJob(job.id, cached);
    return NextResponse.json({ jobId: job.id, cached: true }, { status: 201 });
  }

  waitUntil(enqueueJob(job.id));

  return NextResponse.json({ jobId: job.id, cached: false }, { status: 201 });
}
