import { readFileSync } from "node:fs";
import { FAKE_API } from "../../playwright.auth";
import { budgetVerdict, readBudgets, type Tier } from "../../src/engine/perf/budgets";
import { drawStats, expect, modelsState, test, towerCount, viewOf, worldReady } from "../support/fixtures";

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

type Page = import("@playwright/test").Page;

/** Waits until the draw count holds still over 300 ms, then returns the frame's numbers. */
async function settledStats(page: Page) {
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
  return stats!;
}

type View = { yaw: number; pitch: number; zoom: number };
/** Done when the view's `field` sits inside any of the closed ranges. Plain data, so the page's CSP needs no eval. */
type Mark = { field: keyof View; ranges: Array<[number, number]> };

/**
 * Holds a key until the view says `done`, the way a player turns it (the hook is read-only). The check runs in the
 * page on every frame, so the key is let go within a frame or two of the mark.
 */
async function holdUntil(page: Page, key: string, done: Mark, what: string) {
  await page.keyboard.down(key);
  await page.waitForFunction(
    (m) => {
      const v = (window as unknown as { __mm: { view(): View | null } }).__mm.view();
      return v !== null && m.ranges.some(([lo, hi]) => v[m.field] >= lo && v[m.field] <= hi);
    },
    done,
    { polling: "raf", timeout: 15_000 },
  );
  await page.keyboard.up(key);
  expect(await viewOf(page), what).not.toBeNull();
}

/**
 * S304-AC11: the view turned to each of four sides at the lowest tilt and the furthest zoom; S303-AC8's caps each time.
 * Turning is by Q at 90 degrees a second, so each side is a quarter turn on from the last.
 */
async function countEverySide(page: Page, info: import("@playwright/test").TestInfo, tier: Tier) {
  await holdUntil(page, "KeyF", { field: "pitch", ranges: [[20, 20]] }, "F lowers the camera to 20 degrees");
  await holdUntil(page, "Minus", { field: "zoom", ranges: [[1.6, 1.6]] }, "- steps back to 1.6");
  const sides: Array<[string, Mark | null]> = [
    ["behind", null],
    ["left", { field: "yaw", ranges: [[90, 180]] }],
    ["front", { field: "yaw", ranges: [[179, 180], [-180, -90]] }],
    ["right", { field: "yaw", ranges: [[-90, -1]] }],
  ];
  for (const [side, reached] of sides) {
    if (reached) await holdUntil(page, "KeyQ", reached, `Q turns the view to the ${side}`);
    const stats = await settledStats(page);
    const v = (await viewOf(page))!;
    info.annotations.push({
      type: "draw-calls",
      description: `${PLACE} ${tier}, view ${side} (yaw ${v.yaw.toFixed(0)}, tilt 20, zoom 1.6): ${stats.draws} of ${DRAW_CAP[tier]}, ${stats.triangles} triangles (headless count)`,
    });
    expect(stats.draws, `${tier} draws seen from the ${side}`).toBeLessThanOrEqual(DRAW_CAP[tier]);
    expect(stats.triangles, `${tier} triangles seen from the ${side}`).toBeLessThanOrEqual(TRIANGLE_CAP);
  }
}

async function countTown(page: Page, info: import("@playwright/test").TestInfo, tier: Tier) {
  await page.goto("/");
  await worldReady(page);
  await expect(page.locator("canvas")).toHaveAttribute("data-tier", tier);
  await expect.poll(() => towerCount(page), { message: "the sample town stands" }).toBe(30);
  await expect.poll(() => modelsState(page), { message: "the models are drawn", timeout: 30_000 }).toBe("drawn");
  // The towers draw on the frame after the answer: wait until the count includes them and holds.
  const stats = await settledStats(page);
  info.annotations.push({ type: "draw-calls", description: `${PLACE} ${tier} with models and the sample town: ${stats.draws} of ${DRAW_CAP[tier]} (headless count)` });
  info.annotations.push({ type: "triangles", description: `${PLACE} ${tier} with models and the sample town: ${stats.triangles} of ${TRIANGLE_CAP} (headless count)` });
  expect(stats.draws, `${tier} draws with 30 towers`).toBeLessThanOrEqual(DRAW_CAP[tier]);
  expect(budgetVerdict(stats.triangles, budget.triangles[tier], 1), `${tier} triangles inside the budget`).toBe("ok");
  expect(stats.triangles, `${tier} triangles with the models`).toBeLessThanOrEqual(TRIANGLE_CAP);
}

test("S303-AC8: practice-yard with models and the sample town, desktop", async ({ page }, info) => {
  await countTown(page, info, "desktop");
});

test("S304-AC11: four sides, low tilt, far zoom: within the caps, desktop", async ({ page }, info) => {
  await countTown(page, info, "desktop");
  await countEverySide(page, info, "desktop");
});

test.describe("phone at 390 px", () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  test("S303-AC8: practice-yard with models and the sample town, phone", async ({ page }, info) => {
    await countTown(page, info, "phone");
  });
  test("S304-AC11: four sides, low tilt, far zoom: within the caps, phone", async ({ page }, info) => {
    await countTown(page, info, "phone");
    await countEverySide(page, info, "phone");
  });
});
