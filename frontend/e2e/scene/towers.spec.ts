import { readFileSync } from "node:fs";
import { FAKE_API } from "../../playwright.auth";
import { budgetVerdict, readBudgets, type Tier } from "../../src/engine/perf/budgets";
import { drawStats, expect, modelsState, test, towerCount, worldReady } from "../support/fixtures";

/**
 * S303-AC8 (was S302-AC9, retired in S302 rev 2): the yard with the 30-tower sample town and its models, counted headless
 * (software WebGL) per tier. Draws stay at or under 70 on desktop and 45 on phone, and triangles at or under 100,000.
 * The demo stack serves the sample town; the test checks that all 30 towers stand and the models are drawn before it
 * counts. These are headless counts, not a real GPU's.
 */

const PLACE = "practice-yard";
const DRAW_CAP: Record<Tier, number> = { desktop: 70, phone: 45 };
const TRIANGLE_CAP = 100_000;
const budget = readBudgets(JSON.parse(readFileSync(new URL("../../perf/budgets.json", import.meta.url), "utf8"))).places[PLACE]!;

test.beforeEach(() => {
  test.skip(FAKE_API, "no gated server, so no signed-in root");
});

async function countTown(page: import("@playwright/test").Page, info: import("@playwright/test").TestInfo, tier: Tier) {
  await page.goto("/");
  await worldReady(page);
  await expect(page.locator("canvas")).toHaveAttribute("data-tier", tier);
  await expect.poll(() => towerCount(page), { message: "the sample town stands" }).toBe(30);
  await expect.poll(() => modelsState(page), { message: "the models are drawn", timeout: 30_000 }).toBe("drawn");
  // The towers draw on the frame after the answer: wait until the count includes them and holds.
  let stats = await drawStats(page);
  await expect
    .poll(async () => {
      const before = stats?.draws ?? 0;
      await page.waitForTimeout(300);
      stats = await drawStats(page);
      return (stats?.draws ?? 0) > 0 && stats!.draws === before;
    }, { message: "the draw count has settled" })
    .toBe(true);
  expect(stats, "the hook knows the numbers; unknown is never a pass").not.toBeNull();
  info.annotations.push({ type: "draw-calls", description: `${PLACE} ${tier} with models and the sample town: ${stats!.draws} of ${DRAW_CAP[tier]} (headless count)` });
  info.annotations.push({ type: "triangles", description: `${PLACE} ${tier} with models and the sample town: ${stats!.triangles} of ${TRIANGLE_CAP} (headless count)` });
  expect(stats!.draws, `${tier} draws with 30 towers`).toBeLessThanOrEqual(DRAW_CAP[tier]);
  expect(budgetVerdict(stats!.triangles, budget.triangles[tier], 1), `${tier} triangles inside the budget`).toBe("ok");
  expect(stats!.triangles, `${tier} triangles with the models`).toBeLessThanOrEqual(TRIANGLE_CAP);
}

test("S303-AC8: practice-yard with models and the sample town, desktop", async ({ page }, info) => {
  await countTown(page, info, "desktop");
});

test.describe("phone at 390 px", () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  test("S303-AC8: practice-yard with models and the sample town, phone", async ({ page }, info) => {
    await countTown(page, info, "phone");
  });
});
