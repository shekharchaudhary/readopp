import assert from "node:assert/strict";
import { build } from "esbuild";
import { chromium } from "playwright";

const bundle = await build({
  stdin: { resolveDir: process.cwd(), loader: "tsx", contents: `
    import { createRoot } from "react-dom/client";
    import { LibraryGallery } from "./components/LibraryGallery";
    const items = ["Zulu", "Alpha", "Beta"].map((title, index) => ({
      id: String(index), title, summary: "Story about " + title, url: "https://example.com/" + title,
      panelCount: 3, createdLabel: "Saved story", preview: null,
    }));
    createRoot(document.getElementById("root")).render(<LibraryGallery initialItems={items}/>);
  ` },
  bundle: true, write: false, platform: "browser", format: "iife", jsx: "automatic",
  define: { "process.env.NODE_ENV": '"production"' },
  plugins: [{ name: "fixture-navigation", setup(build) {
    build.onResolve({ filter: /^next\/(link|navigation)$/ }, () => ({ path: "navigation", namespace: "fixture" }));
    build.onLoad({ filter: /.*/, namespace: "fixture" }, () => ({
      loader: "jsx", resolveDir: process.cwd(), contents: `
        export default function Link(props) { return <a {...props}/> }
        export function useRouter() { return {refresh: () => window.refreshed = true} }
      `,
    }));
  } }],
});
const browser = await chromium.launch();
try {
  for (const width of [1280, 390]) {
    const page = await browser.newPage({ viewport: { width, height: 850 } });
    const requests = [];
    page.setDefaultTimeout(5000);
    await page.route("**/*", route => {
      if (route.request().method() === "DELETE") {
        requests.push(new URL(route.request().url()).pathname);
        return route.fulfill(requests.length === 1 ? { status: 500, json: {} } : { json: { ok: true } });
      }
      return route.fulfill({ contentType: "text/html", body: '<main><div id="root"></div></main>' });
    });
    await page.goto("http://fixture.test/library");
    await page.addScriptTag({ content: bundle.outputFiles[0].text });
    const titles = () => page.locator(".library-card h2").allTextContents();
    const button = name => page.getByRole("button", { name, exact: true });
    await page.locator(".library-card").first().waitFor();
    assert.equal(await page.getByRole("link", { name: "New story" }).getAttribute("href"), "/#try");
    assert.deepEqual(await titles(), ["Zulu", "Alpha", "Beta"]);
    await page.getByLabel("Sort stories").selectOption("title");
    assert.deepEqual(await titles(), ["Alpha", "Beta", "Zulu"]);
    await page.getByLabel("Sort stories").selectOption("oldest");
    assert.deepEqual(await titles(), ["Beta", "Alpha", "Zulu"]);
    await page.getByRole("searchbox").fill("Zulu");
    assert.equal(await page.locator(".library-card").count(), 1);
    await page.getByRole("searchbox").fill("missing");
    await page.getByRole("heading", { name: "No matching stories" }).waitFor();
    await button("Clear search").click();
    await button("Delete Alpha").click();
    await page.getByRole("dialog").getByText("Alpha", { exact: true }).waitFor();
    await page.keyboard.press("Escape");
    await button("Delete Alpha").click();
    await button("Cancel").click();
    assert.equal(requests.length, 0);
    await button("Delete Alpha").click();
    await button("Delete story").click();
    await page.getByRole("alert").waitFor();
    assert.deepEqual(await titles(), ["Beta", "Alpha", "Zulu"]);
    await button("Delete story").click();
    await page.getByRole("dialog").waitFor({ state: "hidden" });
    assert.deepEqual(await titles(), ["Beta", "Zulu"]);
    assert.ok(await page.evaluate(() => window.refreshed && localStorage.getItem("readopp.library-change")));
    for (const title of ["Zulu", "Beta"]) {
      await button("Delete " + title).click();
      await button("Delete story").click();
      await page.getByRole("dialog").waitFor({ state: "hidden" });
    }
    await page.getByRole("heading", { name: "Your library is ready." }).waitFor();
    assert.deepEqual(requests, [1, 1, 0, 2].map(id => "/api/explainers/" + id));
    console.log(width, "passed library creation link, sort, search, confirmation, error recovery, removal and empty state");
    await page.close();
  }
} finally { await browser.close(); }
