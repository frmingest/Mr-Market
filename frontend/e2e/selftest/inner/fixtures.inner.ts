import { test, type Taps } from "../../support/fixtures";
import type { Locator } from "@playwright/test";

/**
 * Inner tests for S601-AC5 and S601-AC8. The ones named "bites:" are meant to FAIL; the outer spec
 * (fixtures-bite.spec.ts) checks that each fails for the right reason. The ones named "control:" must pass,
 * so a fixture that fails everything cannot look like it bites.
 */

const ORIGIN = "http://selftest.invalid";
const API = "http://127.0.0.1:8000"; // the fixtures' default API origin (E2E_API_URL unset)

/** A tap on the phone project, a click on the desktop one: the same counter either way. */
const press = (taps: Taps, hasTouch: boolean, target: Locator, why: string) =>
  hasTouch ? taps.tap(target, why) : taps.click(target, why);

test.beforeEach(async ({ page }) => {
  await page.route(`${ORIGIN}/**`, (route) =>
    route.fulfill({
      contentType: "text/html",
      body: "<!doctype html><title>selftest</title><button id=a>a</button><button id=b>b</button><button id=c>c</button>",
    }),
  );
  await page.goto(`${ORIGIN}/`);
});

test("bites: three taps against a limit of two", async ({ page, taps, hasTouch }) => {
  await press(taps, hasTouch, page.locator("#a"), "first");
  await press(taps, hasTouch, page.locator("#b"), "second");
  await press(taps, hasTouch, page.locator("#c"), "third");
  await taps.expectAtMost(2, "cold-load");
});

test("bites: an uncaught page error", async ({ page }) => {
  await page.evaluate(() => {
    setTimeout(() => {
      throw new Error("selftest-uncaught");
    }, 0);
  });
  await page.evaluate(() => new Promise((done) => setTimeout(done, 100)));
});

test("bites: an unlisted console error", async ({ page }) => {
  await page.evaluate(() => console.error("selftest-unlisted-console-error"));
});

test("bites: a demo-stack server error", async ({ page }) => {
  await page.route(`${API}/**`, (route) =>
    route.fulfill({ status: 500, headers: { "access-control-allow-origin": "*" }, body: "selftest" }),
  );
  await page.evaluate((url) => fetch(url).then(() => undefined), `${API}/api/world`);
});

test("bites: a 91-second timeout with no slow tag", async () => {
  test.setTimeout(91_000);
});

test("control: two taps against a limit of two", async ({ page, taps, hasTouch }) => {
  await press(taps, hasTouch, page.locator("#a"), "first");
  await press(taps, hasTouch, page.locator("#b"), "second");
  await taps.expectAtMost(2, "cold-load");
});

test("control: a 90-second timeout with no slow tag", async () => {
  test.setTimeout(90_000);
});

test("control: a 91-second timeout with the slow tag", { tag: "@slow" }, async () => {
  test.setTimeout(91_000);
});
