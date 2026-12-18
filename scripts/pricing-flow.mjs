import assert from "node:assert/strict";
import { chromium } from "playwright";

const base = process.env.TEST_BASE_URL || "http://127.0.0.1:3218";
const browser = await chromium.launch({ headless: true });
try {
  for (const width of [1280, 900, 390, 320]) {
    const page = await browser.newPage({ viewport: { width, height: 980 } });
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    const used = width === 390 || width === 900 ? 2 : 0;
    const isAnonymous = width !== 900;
    await page.route("**/api/quota", (route) =>
      route.fulfill({
        json: {
          isAnonymous,
          plan: "free",
          used,
          max: 2,
          remaining: 2 - used,
          blocked: used === 2,
        },
      }),
    );
    await page.goto(base + "/");
    const composer = page.locator("#try");
    await composer
      .getByText(
        used
          ? /reset[s]? on the first of next month/
          : /2 free stories each month/,
      )
      .waitFor({ timeout: 6000 });
    if (used)
      assert.equal(
        await composer
          .getByRole("button", { name: /Create story/ })
          .isDisabled(),
        true,
      );
    const pricing = page.locator("#pricing");
    await pricing.getByText("$9.99", { exact: true }).waitFor();
    await pricing
      .getByText("2 stories each month", { exact: true })
      .waitFor({ timeout: 4000 });
    await pricing
      .getByText("60 stories each month", { exact: true })
      .waitFor({ timeout: 4000 });
    await pricing.getByRole("button", { name: /Yearly/ }).click();
    await pricing.getByText(/89.88 billed yearly/).waitFor({ timeout: 4000 });
    await pricing.getByRole("link", { name: /Explore Pro/ }).click();
    await page.waitForURL("**/pricing?interval=yearly");
    await page.getByText("$7.49", { exact: true }).waitFor({ timeout: 4000 });
    await page.getByRole("button", { name: "Monthly" }).click();
    await pricing.getByText("$9.99", { exact: true }).waitFor();
    await pricing
      .getByText("2 stories each month", { exact: true })
      .waitFor({ timeout: 4000 });
    await pricing
      .getByText("60 stories each month", { exact: true })
      .waitFor({ timeout: 4000 });
    for (const theme of ["light", "dark"]) {
      if (theme === "dark")
        await page
          .getByRole("button", { name: /Switch to dark theme/ })
          .click();
      assert.equal(
        await page.evaluate(
          () => document.documentElement.scrollWidth > innerWidth,
        ),
        false,
        width + " overflow",
      );
      if (process.env.PRICING_SCREENSHOTS && [390, 1280].includes(width)) {
        await page.evaluate(() =>
          Promise.all(
            document
              .getAnimations()
              .filter((a) => a instanceof CSSTransition)
              .map((a) => a.finished.catch(() => {})),
          ),
        );
        await page.screenshot({
          path: "tmp/pricing-" + width + "-" + theme + ".png",
          fullPage: true,
        });
      }
    }
    if (width < 900) {
      await page.getByRole("button", { name: "Open navigation" }).click();
      await page.locator("#mobile-navigation").getByText("Pricing").waitFor();
    }
    assert.deepEqual(errors, []);
    console.log(
      width,
      "pricing, interval selection, navigation and themes passed",
    );
    await page.close();
  }
} finally {
  await browser.close();
}
