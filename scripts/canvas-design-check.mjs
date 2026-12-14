// Run with node --import tsx scripts/canvas-design-check.mjs. Keep every
// database operation in memory, including during the browser navigation.
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { build } from "esbuild";
import { chromium } from "playwright";

const require = createRequire(import.meta.url);
const ids = ["focus-callout", "engineering-spec", "boarding-pass"];
const version = "2026-10-01T00:00:00Z";
const panels = [1, 2, 3].map(i => ({
  sectionId: "s" + i, heading: "Reuse the keys", caption: "Save the keys once and reuse them at every step.",
  content: '<svg data-readopp-canvas-override="true"><text>Handmade slide</text></svg>',
  format: "svg", edited: true, themeColor: "#734014", storyColors: { background: "#ffffff", foreground: "#332211" },
}));
const original = {
  id: "story", user_id: "owner", job_id: "job", title: "Cache notes", url: "https://example.com/source",
  audience_level: "professional", summary: "A reading guide.", template: "engineering-spec",
  created_at: version, updated_at: version, panels,
};
const rows = [structuredClone(original)];
let viewer = "owner";
const client = {
  from(table) {
    const filters = {};
    return {
      select() { return this; },
      eq(key, value) { filters[key] = value; return this; },
      async maybeSingle() {
        return { data: table === "explainers" && rows.find(row =>
          Object.entries(filters).every(([k, v]) => row[k] === v)) || null };
      },
      async insert(row) {
        assert.equal(table, "explainers");
        assert.equal(row.user_id, viewer);
        rows.push({ ...row, created_at: version, updated_at: version });
        return { error: null };
      },
    };
  },
};
require.cache[require.resolve("../lib/supabase/server.ts")] = { exports: {
  getAdminSupabase: () => client, getServerSupabase: () => client, getCurrentUserId: () => viewer,
  getOrCreateUser: async () => ({ userId: viewer, isAnonymous: false }),
} };
const { GET: catalog } = require("../app/api/templates/route.ts");
const { GET: render } = require("../app/api/explainers/[id]/panels/[sectionId]/template-html/route.ts");
const { POST: save } = require("../app/api/explainers/[id]/design-copy/route.ts");
const base = "http://fixture.test";
const request = (data) => save(new Request(base, { method: "POST", body: JSON.stringify(data) }), { params: { id: "story" } });
const preview = (id, template) => render(new Request(base + (template ? "?template=" + template : "")),
  { params: { id, sectionId: "s1" } }).then(response => response.text());
const body = { template: ids[2], version };
viewer = null;
assert.equal((await request(body)).status, 401);
viewer = "another-user";
assert.equal((await request(body)).status, 404);
viewer = "owner";
assert.equal((await request({ ...body, version: "stale" })).status, 409);
assert.equal((await request({ ...body, template: "not-a-design" })).status, 400);
assert.equal(rows.length, 1);
const originalHtml = await preview("story");
assert.match(originalHtml, /Handmade slide/);
const previews = await Promise.all(ids.map(id => preview("story", id)));
assert.equal(new Set(previews).size, ids.length);
for (const html of previews) {
  assert.doesNotMatch(html, /Handmade slide/);
  assert.match(html, /Reuse/);
}
const getOptions = () => catalog(new Request(base + "/api/templates?explainerId=story")).then(r => r.json());
const options = await getOptions();
assert.equal(options.customPanelCount, 3);
assert.equal(options.previewSectionId, "s1");
options.templates = options.templates.filter(o => ids.includes(o.id));

const bundle = await build({
  stdin: { resolveDir: process.cwd(), loader: "tsx", contents: `
    import { createRoot } from "react-dom/client";
    import { TemplatePicker } from "./components/TemplatePicker";
    localStorage.setItem("readopp.design-library.v1", JSON.stringify({recent: ${JSON.stringify(ids)}, favorites: [], designs: []}));
    createRoot(document.getElementById("app")).render(<TemplatePicker explainerId="story"
      current="engineering-spec" panels={${JSON.stringify(panels)}} copyVersion="${version}" />);
  ` },
  bundle: true, write: false, platform: "browser", format: "iife", jsx: "automatic",
  define: { "process.env.NODE_ENV": '"production"' },
});

const browser = await chromium.launch();
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 850 } });
  page.setDefaultTimeout(7000);
  const errors = [];
  page.on("pageerror", error => errors.push(error.message));
  await page.route("**/*", async route => {
    const req = route.request();
    const url = new URL(req.url());
    if (url.pathname === "/api/templates") return route.fulfill({ json: options });
    if (url.pathname.endsWith("/template-html")) {
      const html = await preview("story", url.searchParams.get("template"));
      return route.fulfill({ contentType: "text/html", body: html });
    }
    if (url.pathname === "/api/explainers/story/design-copy") {
      const response = await request(req.postDataJSON());
      return route.fulfill({ status: response.status, json: await response.json() });
    }
    assert.equal(req.method(), "GET");
    return route.fulfill({ contentType: "text/html", body: '<main id="app"></main>' });
  });
  await page.goto(base);
  await page.addScriptTag({ content: bundle.outputFiles[0].text });
  const button = name => page.getByRole("button", { name, exact: true });
  await page.getByRole("button", { name: /Engineering Spec/ }).click();
  await button("Recent").click();
  await page.locator('[data-template-preview-state="ready"]').nth(2).waitFor();
  await button("Favorite Focus Callout").click();
  await button("Remove Focus Callout from Recent").click();
  assert.equal(await page.locator("[data-template-card-id]").count(), 2);
  const library = await page.evaluate(() => JSON.parse(localStorage.getItem("readopp.design-library.v1")));
  assert.deepEqual(library.recent, ids.slice(1));
  assert.deepEqual(library.favorites, [ids[0]]);
  await button("Compare Boarding Pass").click();
  await button("Next panel").click();
  await page.getByText(/Panel 2 of 3/).waitFor();
  await button("Back to templates").click();
  assert.equal(rows.length, 1);
  await button("Save a copy with Boarding Pass").click();
  await page.waitForURL("**/e/*");
  assert.equal(rows.length, 2);
  assert.equal(page.url(), base + "/e/" + rows[1].id);
  assert.equal(rows[1].template, ids[2]);
  assert.equal(await preview(rows[1].id), previews[2]);
  assert.deepEqual(rows[0], original);
  assert.equal(await preview("story"), originalHtml);
  assert.deepEqual(errors, []);
} finally { await browser.close(); }

rows[0].panels[1].content = "<svg/>";
assert.equal((await getOptions()).previewSectionId, "s2");
assert.equal(await preview("story", ids[0]), originalHtml);
assert.equal((await request(body)).status, 409);
console.log("Passed distinct template previews, Recent removal, comparison, owner-only save, original preservation and mixed stories.");
