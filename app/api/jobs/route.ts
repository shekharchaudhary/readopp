import { NextResponse } from "next/server";
import { waitUntil } from "@vercel/functions";
import { designCacheKey } from "@/lib/shared/socialTemplates";
import { CreateJobRequestSchema } from "@/lib/shared/schemas";
import { findCachedExplainer, cacheKeyFor, completeJob } from "@/lib/store";
import { enqueueJob } from "@/lib/pipeline/runner";
import "@/lib/pipeline/registerRunner";
import { isApiKeyConfigured } from "@/lib/anthropic";
import { getOrCreateUser } from "@/lib/supabase/server";
import { startStoryJob } from "@/lib/startStoryJob";
import { trackProductEvent } from "@/lib/analytics";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(req: Request) {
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

  // Anonymous sign-in if needed. Every job has an owner from this point on,
  // even before the user signs in with a real identity.
  let userId: string;
  let isAnonymous: boolean;
  try {
    ({ userId, isAnonymous } = await getOrCreateUser());
  } catch (e) {
    return NextResponse.json(
      { error: (e as Error).message },
      { status: 500 }
    );
  }

  // Cache-key short-circuit (per-user): if this user has already generated
  // this exact (url + audience), reuse it without counting against the
  // free-tier quota.
  const key = designCacheKey(cacheKeyFor(url, audienceLevel, style, publishingGoal, voiceProfileId), socialTemplate);
  const cached = await findCachedExplainer(userId, key, socialTemplate);

  const job = await startStoryJob(isAnonymous, !!cached, { url, audienceLevel, style, publishingGoal, voiceProfileId, userId, socialTemplate, cacheKey: key });
  if (job instanceof Response) return job;
  void trackProductEvent({ userId, name: "job_started", properties: { audienceLevel, style, publishingGoal, cached: Boolean(cached), sourceType: "url" } });

  if (cached) {
    await completeJob(job.id, cached);
    return NextResponse.json({ jobId: job.id, cached: true }, { status: 201 });
  }

  waitUntil(enqueueJob(job.id));

  return NextResponse.json({ jobId: job.id, cached: false }, { status: 201 });
}
