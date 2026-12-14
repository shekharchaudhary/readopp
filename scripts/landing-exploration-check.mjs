import assert from "node:assert/strict";
import { chromium } from "playwright";

const base = process.env.BASE_URL || "http://127.0.0.1:3000";
const browser = await chromium.launch();

try {
  for (const width of [1440, 768, 390, 320]) {
    const touch = width < 960;
    const page = await browser.newPage({
      viewport: { width, height: 844 },
      isMobile: touch, hasTouch: touch,
      reducedMotion: width === 320 ? "reduce" : "no-preference",
    });
    const errors = [];
    const requests = [];
    page.setDefaultTimeout(6500);
    page.on("pageerror", error => errors.push(error.message));
    await page.route("**/api/quota", route => route.fulfill({ json: { blocked: false, isAnonymous: true, max: null } }));
    await page.route("**/api/jobs**", route => {
      const req = route.request();
      requests.push(req.url().endsWith("/upload") ? req.postData() : req.postDataJSON());
      return route.fulfill({ status: 503, json: { error: "Test server unavailable." } });
    });
    await page.goto(base, { waitUntil: "domcontentloaded" });
    await page.locator('[data-pretext-waterfall="ready"]').waitFor();
    await page.getByRole("heading", { name: "Turn your ideas into visual stories.", exact: true }).waitFor();
    const button = name => page.getByRole("button", { name, exact: true });
    const card = page.locator(".deck-front");
    await button("Next story panel").click();
    assert.equal(await card.getAttribute("data-page"), "1");
    await page.keyboard.press("ArrowLeft");
    assert.equal(await card.getAttribute("data-page"), "0");
    await button("Previous story panel").click();
    assert.equal(await card.getAttribute("data-page"), "3");
    if (touch) {
      const cdp = await page.context().newCDPSession(page);
      const { x, y, width: w } = await card.boundingBox();
      for (const [type, offset] of [["touchStart", .8], ["touchMove", .2], ["touchEnd", 0]]) {
        await cdp.send("Input.dispatchTouchEvent", { type, touchPoints: offset ? [{ x: x + w * offset, y: y + w * .6 }] : [] });
      }
      await page.locator('.deck-front[data-page="0"]').waitFor();
      await page.locator(".hero-shortcuts a[href='#try']").click();
    } else {
      await page.getByRole("link", { name: "Start creating" }).click();
    }
    await page.waitForFunction(() => location.hash === "#try");
    const url = page.getByRole("textbox", { name: "Paste a public link" });
    await url.fill("https://example.org/reading");
    assert.equal(await button("Auto").getAttribute("aria-pressed"), "true");
    await button("Instagram").click();
    assert.equal(await button("Instagram").getAttribute("aria-pressed"), "true");
    const styles = page.getByRole("combobox", { name: "Post style" });
    assert.equal(await styles.locator("option").count(), 21);
    await styles.selectOption("instagram-leap");
    await button("Notion").click();
    await page.getByLabel("Shared Notion link").fill("https://example.org/incorrect");
    await button("Create story →").click();
    await page.getByText(/Paste a public Notion/).waitFor();
    assert.equal(requests.length, 0);
    await page.keyboard.press("Escape");
    assert.equal(await url.inputValue(), "https://example.org/reading");
    await page.locator("#try summary").click();
    await button("Discuss").click();
    await button("Technical").click();
    await button("Create story →").click();
    await page.getByText("Test server unavailable.").waitFor();
    assert.equal(requests.length, 1);
    assert.equal(requests[0].url, "https://example.org/reading");
    assert.equal(requests[0].publishingGoal, "start_discussion");
    assert.equal(requests[0].audienceLevel, "technical");
    assert.equal(requests[0].socialTemplate, "instagram-leap");
    await button("TikTok").click();
    assert.equal(await styles.inputValue(), "tiktok-leap");
    await styles.selectOption("tiktok-trail");
    await page.locator('input[type="file"]').setInputFiles({ name: "sample.txt", mimeType: "text/plain", buffer: Buffer.from("Sample notes") });
    await page.waitForFunction(() => document.querySelector(".interactive-source").ariaBusy === "false");
    assert.match(requests[1], /name="socialTemplate"\s+tiktok-trail/);
    await button("Auto").click();
    await button("Create story →").click();
    await page.waitForFunction(() => document.querySelector(".interactive-source").ariaBusy === "false");
    assert.equal(requests.length, 3);
    assert.ok(!("socialTemplate" in requests[2]));
    await page.locator('input[type="file"]').setInputFiles({ name: "sample.csv", mimeType: "text/csv", buffer: Buffer.from("a,b") });
    await page.getByRole("alert").filter({ hasText: "Upload a PDF" }).waitFor();
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), width);
    if (width < 900) await button("Open navigation").click();
    await page.getByRole("link", { name: "Templates", exact: true }).click();
    await page.waitForFunction(() => location.hash === "#templates");
    await button("Next templates").click();
    await page.waitForFunction(() => document.querySelector(".print-row").scrollLeft > 60);
    await button("Previous templates").click();
    await page.waitForFunction(() => document.querySelector(".print-row").scrollLeft < 2);
    const first = button("Preview Risograph Zine");
    await first.click();
    const dialog = page.getByRole("dialog");
    await dialog.waitFor();
    const names = await page.locator(".print-row button > span").allTextContents();
    assert.equal(names.length, 6);
    for (const name of names) {
      assert.equal(await dialog.locator("h3").textContent(), name.replace("↗", ""));
      await dialog.locator("img").evaluate(img => img.decode());
      assert.ok(await dialog.evaluate(el => el.scrollWidth <= el.clientWidth));
      await button("Next design").click();
    }
    await page.keyboard.press("ArrowLeft");
    assert.equal(await dialog.locator("h3").textContent(), "Highlighter Reader");
    await page.keyboard.press("Escape");
    await dialog.waitFor({ state: "hidden" });
    assert.equal(await first.evaluate(el => el === document.activeElement), true);
    const demo = page.locator("#workflow-example");
    await page.getByRole("button", { name: /Add your source/ }).click();
    await demo.getByRole("button", { name: /phone in another room/ }).click();
    await button("Review brief →").press("Enter");
    const headline = demo.getByLabel("Cover headline");
    await demo.locator("input:focus").waitFor();
    assert.equal(await headline.inputValue(), "Give the page some quiet.");
    await headline.fill("One page at a time.");
    await button("Preview cover →").click();
    await button("Dusk").click();
    assert.equal(await demo.locator(".demo-cover h3").textContent(), "One page at a time.");
    assert.equal(await demo.locator(".demo-cover").getAttribute("data-theme"), "Dusk");
    await button("← Back").click();
    assert.equal(await headline.inputValue(), "One page at a time.");
    assert.equal(requests.length, 3);
    assert.deepEqual(errors, []);
    console.log(width, "story navigation, source validation, brief, gallery, walkthrough and keyboard controls passed");
    await page.close();
  }
} finally {
  await browser.close();
}
