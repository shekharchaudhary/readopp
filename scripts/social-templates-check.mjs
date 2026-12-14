// node --import tsx scripts/social-templates-check.mjs
// Real job routes, store, brief handoff and design selection. Keep all model,
// network and database work local to this process.
import assert from "node:assert/strict";
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
function mock(path, exports) {
  require.cache[require.resolve(path)] = { exports };
}

const tables = { jobs: [], explainers: [], job_events: [], product_events: [] };
const db = {
  from(name) {
    const rows = tables[name];
    const filters = {};
    let patch;
    return {
      insert(row) {
        const now = new Date().toISOString();
        const record = { id: String(rows.length + 1), created_at: now, updated_at: now, ...row };
        rows.push(record);
        return this.eq("id", record.id);
      },
      upsert(row) {
        const found = rows.find(s => s.id === row.id);
        if (found) Object.assign(found, row);
        else this.insert(row);
        return this;
      },
      select() { return this; }, order() { return this; }, limit() { return this; },
      abortSignal() { return this; },
      eq(k, v) { filters[k] = v; return this; },
      update(row) { patch = row; return this; },
      async maybeSingle() {
        const record = rows.findLast(row => Object.entries(filters).every(([k,v]) => row[k] === v));
        if (record && patch) Object.assign(record, patch);
        return { data: structuredClone(record) };
      },
    };
  },
};
mock("../lib/supabase/server.ts", {
  getAdminSupabase: () => db, getServerSupabase: () => db,
  getOrCreateUser: async () => ({ userId: "owner", isAnonymous: false }),
});
mock("../lib/anthropic.ts", { isApiKeyConfigured: () => true, ModelServiceError: class extends Error {} });
mock("../lib/pipeline/runner.ts", { enqueueJob: async () => {}, registerJobRunner() {} });
mock("@vercel/functions", { waitUntil() {} });
const { ComprehensionSchema, JobSchema } = require("../lib/shared/schemas.ts");
const url = "https://example.org/notes";
const heading = "Protect your attention";
const caption = "Close extra tabs before starting a focused reading session.";
mock("../lib/agents/ingest.ts", {
  IngestError: class extends Error {},
  runIngest: async () => ({ url, title: heading, text: caption, wordCount: 10 }),
});
mock("../lib/agents/comprehension.ts", {
  runComprehension: async () => ComprehensionSchema.parse({
    oneLineSummary: caption, coreIdea: heading, audienceLevel: "general", keyClaims: [caption],
  }),
  summarizeComprehension: () => heading,
});
mock("../lib/agents/structure.ts", {
  runStructure: async () => ({ title: heading, sections: [{ id: "one", heading, sourceClaimIndexes: [0] }] }),
  summarizeOutline: () => heading,
});
mock("../lib/agents/planner.ts", { runPlanner: async () => ({ sectionId: "one", caption }) });
mock("../lib/agents/render.ts", { runRenderPanel: async () => ({
  sectionId: "one", heading, caption, content: "<svg/>", format: "svg",
  validated: true, fallback: false, edited: false,
}) });
mock("../lib/agents/socialPack.ts", { runSocialPack: async () => ({ hashtags: [], caption, altTexts: [{ sectionId: "one", text: caption }] }) });
const { runJob } = require("../lib/pipeline/orchestrator.ts");
const { getJob, updateJob, cacheKeyFor } = require("../lib/store.ts");
const { POST: submit } = require("../app/api/jobs/route.ts");
const { POST: upload } = require("../app/api/jobs/upload/route.ts");
const { getTemplate } = require("../lib/templates/registry.ts");
const { createEditableTemplateScene } = require("../lib/editor/templateScene.ts");
const { renderEditableSceneSvg } = require("../lib/editor/renderSceneSvg.ts");
const { buildVideoHtml } = require("../lib/export/buildVideoHtml.ts");

async function send(file, socialTemplate) {
  const body = new FormData();
  body.append("file", new File([caption.repeat(20)], "article.txt", { type: "text/plain" }));
  if (socialTemplate) body.append("socialTemplate", socialTemplate);
  return (file ? upload : submit)(new Request(url, {
    method: "POST", body: file ? body : JSON.stringify({ url, socialTemplate }),
  }));
}
for (const file of [false, true]) {
  assert.equal((await send(file, "bogus")).status, 400);
  const keys = new Set();
  for (const template of [undefined, "instagram-carousel", "tiktok-story", "instagram-leap", "tiktok-trail", "tiktok-checklist"]) {
    const response = await send(file, template);
    const result = await response.json();
    assert.equal(response.status, 201, JSON.stringify(result));
    const id = result.jobId;
    const initial = JobSchema.parse(await getJob(id));
    if (!file && !template) assert.equal(initial.cacheKey, cacheKeyFor(url, "general"));
    keys.add(initial.cacheKey);
    assert.equal(initial.pipelineState?.socialTemplate, template);
    await runJob(id);
    const review = await getJob(id);
    assert.equal(review.status, "awaiting_approval");
    assert.equal(review.pipelineState.socialTemplate, template);
    await updateJob(id, { briefApproved: true });
    await runJob(id);
    const saved = await getJob(id);
    assert.equal(saved.status, "completed", JSON.stringify(saved.error));
    if (!template) continue;
    const explainer = saved.explainer;
    assert.equal(explainer.template, template);
    const format = template.startsWith("tiktok-") ? "vertical" : "square";
    const scene = createEditableTemplateScene({ explainer, panel: explainer.panels[0], panelIndex: 1, totalPanels: 1, template });
    assert.ok(renderEditableSceneSvg(scene).includes('viewBox="0 0 1080 ' + (format === "vertical" ? 1920 : 1080) + '"'));
    if (template === "instagram-leap" || template === "tiktok-trail") {
      assert.ok(renderEditableSceneSvg(scene).includes("data:image/webp;base64,"));
      assert.ok(scene.elements.some(element => element.type === "text" && !element.locked));
    }
    const video = await buildVideoHtml({ template: getTemplate(template), explainer, format });
    assert.ok(video.html.includes(heading));
    const hit = await (await send(file, template)).json();
    assert.equal(hit.cached, true);
    assert.equal((await getJob(hit.jobId)).explainerId, explainer.id);
  }
  assert.equal(keys.size, 6);
}
console.log("Link and upload requests passed validation, approval, design selection, cache reuse, canvas and video layout checks.");
