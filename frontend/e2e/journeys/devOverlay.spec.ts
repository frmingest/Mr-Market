import { FAKE_API } from "../../playwright.auth";
import { expect, test, worldReady } from "../support/fixtures";

/**
 * S301-AC12: the developer view, against the gated server and the built yard. It reads the page only (the numbers on the
 * overlay), so the same checks hold on a production build.
 */

test.beforeEach(() => {
  test.skip(FAKE_API, "no gated server, so no sign-in and no signed-in root");
});

const value = (page: import("@playwright/test").Page, line: string) => page.locator(`[data-testid='dev-overlay'] [data-line='${line}'] b`);

test("S301-AC12: P shows draw calls, triangles and fps, and a second P hides them", async ({ page, taps }) => {
  await taps.coldLoad("/");
  const overlay = page.getByTestId("dev-overlay");
  await expect(overlay, "off until asked").toHaveCount(0);
  await page.keyboard.press("p");
  await expect(overlay).toHaveCount(1);
  for (const line of ["draws", "triangles", "fps"]) {
    await expect(value(page, line), `${line} is a real number once the yard draws`).toHaveText(/^[1-9]\d*$/);
  }
  await page.keyboard.press("p");
  await expect(overlay).toHaveCount(0);
});

test("S301-AC12: in the Plain view the lines show ?, and the yard brings numbers back", async ({ page, taps }) => {
  await taps.coldLoad("/?debug");
  await expect(value(page, "draws")).toHaveText(/^[1-9]\d*$/);
  await page.keyboard.press("v");
  await expect(page.getByTestId("town-plain"), "the Plain view lists the sample town (S302-AC14)").toBeVisible();
  for (const line of ["draws", "triangles", "fps"]) await expect(value(page, line)).toHaveText("?");
  await page.keyboard.press("v");
  await worldReady(page);
  await expect(value(page, "draws")).toHaveText(/^[1-9]\d*$/);
});

test("S301-AC12: ?debug starts it open @phone", async ({ page, taps }) => {
  await taps.coldLoad("/?debug");
  await expect(page.getByTestId("dev-overlay")).toHaveCount(1);
  await expect(value(page, "draws")).toHaveText(/^[1-9]\d*$/);
  await expect(value(page, "fps")).toHaveText(/^[1-9]\d*$/);
  // The overlay never hides Sign out (player-checker found it did).
  const o = (await page.getByTestId("dev-overlay").boundingBox())!;
  const s = (await page.locator(".login-out").boundingBox())!;
  const apart = o.y >= s.y + s.height || s.y >= o.y + o.height || o.x >= s.x + s.width || s.x >= o.x + o.width;
  expect(apart, "the developer view leaves Sign out uncovered").toBe(true);
});
