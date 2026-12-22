import { LOCAL_MODE, LOCAL_OWNER } from "./localMode";
import { createJob } from "./store";

export async function startStoryJob(input: Omit<Parameters<typeof createJob>[0], "storyLimit">) {
  const owner = LOCAL_MODE ? LOCAL_OWNER : process.env.READOPP_OWNER_ID;
  if (!owner || input.userId !== owner) {
    return Response.json({ error: "Owner sign-in required." }, { status: 403 });
  }
  try {
    // The database only meters jobs carrying a storyLimit.
    return await createJob({ ...input, storyLimit: undefined });
  } catch {
    return Response.json({ error: "Could not start your story. Please try again." }, { status: 503 });
  }
}
