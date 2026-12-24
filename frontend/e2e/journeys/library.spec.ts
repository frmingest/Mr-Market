import type { Page } from "@playwright/test";
import { FAKE_API } from "../../playwright.auth";
import { yardPlan } from "../../src/places/practice-yard/plan";
import { expect, figureAt, test, worldReady } from "../support/fixtures";
import { sampleAnswer } from "../support/walk";

/** S110: walk up to the library. The stack serves the sample town, so the real town and its answers are routed here. */

test.beforeEach(() => {
  test.skip(FAKE_API, "no gated server, so no signed-in root");
});

// A quarter of the pixels: the walk is paced by the software renderer (as towers.spec.ts does).
test.use({ viewport: { width: 720, height: 450 } });

/** Holds one arrow until `there` is true: the library is wide, so no exact spot is needed on a slow machine. */
async function walkUntil(page: Page, key: string, there: () => Promise<boolean>) {
  await page.keyboard.down(key);
  try {
    await expect.poll(there, { timeout: 40_000, intervals: [100] }).toBe(true);
  } finally {
    await page.keyboard.up(key);
  }
}

test("S110-AC1: walk up to the library and its plate names it; walking away takes the plate with it", async ({ page }) => {
  test.setTimeout(90_000); // one walk of about 12 m at the software renderer's pace
  await page.route("**/api/world", (r) => r.fulfill({ json: { ...sampleAnswer(), mode: "real" } }));
  const place = { year: 2025, too_old: false, newer_refused: false };
  await page.route("**/api/library", (r) =>
    r.fulfill({ json: { companies: [{ id: "a", name: "Pip's Lemonade", state: "read", ...place }, { id: "b", name: "Quokka Kites", state: "not_read", ...place, year: null }] } }),
  );
  await page.goto("/");
  await worldReady(page);
  await expect.poll(() => page.evaluate(() => (window as unknown as { __mm: { library: () => unknown } }).__mm.library())).toEqual({ places: 2, books: 1 });

  const home = yardPlan.library;
  const plate = page.getByTestId("knock-plate").filter({ hasText: "Library" });
  // North first, past the cart and the cargo, then east along the shelf's south side.
  await walkUntil(page, "ArrowUp", async () => (await figureAt(page))!.z < home.z + home.d / 2 + 2.5);
  await walkUntil(page, "ArrowRight", async () => (await figureAt(page))!.x > home.x - home.w / 2 + 0.3);
  await walkUntil(page, "ArrowUp", () => plate.isVisible());
  await expect(plate.getByRole("button")).toHaveCount(0); // nothing to open until the panel is built (T3)
  await walkUntil(page, "ArrowDown", async () => (await plate.count()) === 0);
});
