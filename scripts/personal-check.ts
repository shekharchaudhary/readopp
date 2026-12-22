import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

test("Personal mode persists stories without a cloud session, payment or quota", async () => {
  process.env.NEXT_PUBLIC_READOPP_LOCAL = "1";
  process.env.READOPP_DATA_DIR = mkdtempSync(join(tmpdir(), "readopp-check-"));
  const store = await import("../lib/store");
  const { startStoryJob } = await import("../lib/startStoryJob");
  const { getOrCreateUser, getAdminSupabase, getServerSupabase } = await import("../lib/supabase/server");
  const { currentEntitlement } = await import("../lib/entitlements");
  assert.throws(getAdminSupabase);
  assert.throws(getServerSupabase);
  const { userId } = await getOrCreateUser();
  assert.equal(userId, "local");
  assert.equal((await currentEntitlement()).plan, "pro");
  const { ExplainerSchema } = await import("../lib/shared/schemas");
  const story = ExplainerSchema.parse({
    id: "test", jobId: "legacy", title: "Personal test", url: "https://example.org",
    summary: "Fixture", createdAt: new Date().toISOString(), audienceLevel: "general",
    panels: [{ sectionId: "a", heading: "Heading", caption: "Body", format: "svg",
      content: '<svg viewBox="0 0 680 480"></svg>', validated: true, fallback: false }],
  });
  writeFileSync(join(process.env.READOPP_DATA_DIR, "store.json"), JSON.stringify({ explainers: [["test", story]] }));
  assert.equal((await store.listRecentExplainers(userId)).length, 1);
  for (let i = 0; i < 4; i++) {
    const job = await startStoryJob({ url: story.url + "/" + i, userId, audienceLevel: "general" });
    assert(!(job instanceof Response));
    assert.equal(job.pipelineState?.storyLimit, undefined);
    const event = await store.emitEvent(job.id, { type: "job.status", data: { status: "queued" } });
    assert.deepEqual(await store.listEvents(job.id), [event]);
    assert.deepEqual(await store.listEventsSince(job.id, event.seq), []);
    await store.completeJob(job.id, { ...story, id: "story-" + i, jobId: job.id });
    assert.equal((await store.getJob(job.id))?.status, "completed");
    assert.equal((await store.findCachedExplainer(userId, job.cacheKey))?.id, "story-" + i);
  }
  const update = await store.updatePanel("test", "a", { heading: "Edited" });
  assert.equal(update?.panels[0].heading, "Edited");
  assert.equal(await store.savePanels("test", story.panels, story.createdAt), undefined);
  assert.equal((await store.insertBlankPanel("test"))?.explainer.panels.length, 2);
  assert.equal((await store.updateExplainerDesign("test", { template: "magazine-cover" }))?.template, "magazine-cover");
  const scene = { explainerId: "test", sectionId: "a", userId, scene: { objects: [] } };
  await store.savePanelScene(scene);
  assert.deepEqual((await store.getPanelScene("test", "a"))?.scene, scene.scene);
  await store.upsertBrandKit(userId, { authorName: "Local test" });
  assert.equal((await store.getBrandKit(userId))?.authorName, "Local test");
  assert(await store.deleteExplainer("test"));
  assert.equal(await store.getPanelScene("test", "a"), null);
  assert.equal((await store.listRecentExplainers(userId)).length, 4);
});
