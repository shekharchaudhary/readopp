import { createJob, StoryLimitError } from "./store";
import { quotaFor, limitResponse } from "./quota";

export async function startStoryJob(isAnonymous: boolean, cached: boolean, input: Parameters<typeof createJob>[0]) {
  try {
    const quota = cached ? null : await quotaFor(input.userId, isAnonymous);
    if (quota?.blocked) return limitResponse(quota);
    try {
      return await createJob({ ...input, storyLimit: quota?.max });
    } catch (error) {
      // A concurrent request may have taken the last slot after the initial read.
      if (error instanceof StoryLimitError) return limitResponse(await quotaFor(input.userId, isAnonymous));
      throw error;
    }
  } catch {
    return Response.json({ error: "Could not start your story. Please try again." }, { status: 503 });
  }
}
