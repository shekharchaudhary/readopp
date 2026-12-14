import assert from "node:assert/strict";
import { chromium } from "playwright";

const browser = await chromium.launch();
const base = process.env.BASE_URL || "http://127.0.0.1:3000";
try {
  for (const [width, reduced] of [[1440, false], [780, false], [390, false], [320, true]]) {
    const page = await browser.newPage({
      viewport: { width, height: 900 },
      reducedMotion: reduced ? "reduce" : "no-preference",
      hasTouch: width < 500,
    });
    page.setDefaultTimeout(9000);
    const errors = [];
    page.on("pageerror", error => errors.push(error.message));
    if (width === 390) await page.addInitScript(() => localStorage.setItem("theme", "dark"));
    await page.goto(base + "/samples#text-motion", { waitUntil: "domcontentloaded" });
    const preview = page.locator("[data-pretext-preview]");
    const lines = preview.locator("g text");
    await lines.first().waitFor();
    const original = (await lines.allTextContents()).join("");
    const oldLines = await lines.count();
    const slider = page.getByLabel(/Text width/);
    await slider.press("Home");
    assert.equal(await slider.inputValue(), "260");
    assert.ok(await lines.count() > oldLines);
    const sun = preview.locator("circle");
    const control = preview.getByRole("button");
    const before = await sun.getAttribute("cy");
    const button = name => page.getByRole("button", { name, exact: true });
    const picker = page.getByRole("group", { name: "Typeface" });
    const choices = picker.getByRole("button");
    assert.equal(await choices.count(), 8);
    const waitForFace = () => page.waitForFunction(() => {
      const selected = getComputedStyle(document.querySelector('.type-faces [aria-pressed="true"] span'));
      const rendered = getComputedStyle(document.querySelector('[data-pretext-preview] g text'));
      return ["fontFamily", "fontWeight", "fontStyle"].every(prop => selected[prop] === rendered[prop]);
    });
    const families = new Set();
    for (const choice of await choices.all()) {
      if (width < 500) await choice.tap();
      else await choice.press("Enter");
      assert.equal(await choice.getAttribute("aria-pressed"), "true");
      assert.equal(await picker.locator('[aria-pressed="true"]').count(), 1);
      await waitForFace();
      families.add(await lines.first().evaluate(el => getComputedStyle(el).fontFamily));
      assert.equal((await lines.allTextContents()).join(""), original);
      assert.equal(await slider.inputValue(), "260");
      assert.equal(await sun.getAttribute("cy"), before);
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), width);
    }
    assert.equal(families.size, 8);
    const play = button("Play animation");
    if (reduced) {
      assert.equal(await play.isDisabled(), true);
      await page.waitForTimeout(250);
      assert.equal(await sun.getAttribute("cy"), before);
    } else {
      await play.click();
      await page.waitForTimeout(350);
      assert.notEqual(await sun.getAttribute("cy"), before);
      await button("Pause animation").click();
      const paused = await sun.getAttribute("cy");
      await page.waitForTimeout(200);
      assert.equal(await sun.getAttribute("cy"), paused);
    }
    await slider.press("End");
    await control.press("ArrowLeft");
    const x = Number(await sun.getAttribute("cx"));
    await control.press("ArrowLeft");
    assert.equal(Number(await sun.getAttribute("cx")), x - 18);
    await preview.scrollIntoViewIfNeeded();
    await page.waitForTimeout(450);
    const box = await sun.boundingBox();
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    await page.mouse.down();
    await page.mouse.move(box.x - 20, box.y + box.height / 2, { steps: 6 });
    await page.mouse.up();
    assert.ok(Number(await sun.getAttribute("cx")) < x - 20);
    await button("Sans").click();
    await button("Edit text").click();
    const passage = page.getByRole("textbox", { name: "Sample passage" });
    const custom = "A new story begins. ".repeat(7).trim();
    await passage.fill(custom);
    await page.waitForFunction(() => document.querySelector("[data-pretext-preview] g text")?.textContent?.startsWith("A "));
    await slider.press("Home");
    assert.equal((await lines.allTextContents()).join(""), custom);
    await button("Hand").click();
    await waitForFace();
    assert.equal((await lines.allTextContents()).join(""), custom);
    await button("Restore passage").click();
    await button("Serif").click();
    await button("Done").click();
    await slider.press("End");
    await page.waitForFunction(() => document.querySelector("[data-pretext-preview] g text")?.textContent?.startsWith("I "));
    assert.equal((await lines.allTextContents()).join(""), original);

    const gallery = page.locator("#metaphors");
    const cards = gallery.locator(".sample-story");
    assert.equal(await cards.count(), 4);
    for (const name of ["Iceberg", "Mountain", "Confluence", "Device"]) {
      await gallery.locator(".sample-filters button").filter({ hasText: name }).click();
      assert.equal(await cards.count(), 1);
      const pins = cards.locator(".sample-scene button");
      for (const pin of await pins.all()) {
        if (width < 500) await pin.tap();
        else await pin.click();
        assert.equal(await pin.getAttribute("aria-pressed"), "true");
        const label = (await pin.getAttribute("aria-label")).slice(3);
        assert.ok((await cards.locator("strong").textContent()).endsWith(label));
      }
      await button("Next " + name + " annotation").click();
      assert.equal(await pins.first().getAttribute("aria-pressed"), "true");
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), width);
    }
    await button("All examples").click();
    assert.equal(await cards.count(), 4);
    assert.deepEqual(errors, []);
    console.log(width, "passed typography, playback preferences, drag, keyboard, editing and all annotations");
    await page.close();
  }
} finally {
  await browser.close();
}
