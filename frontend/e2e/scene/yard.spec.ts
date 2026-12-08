import { FAKE_API } from "../../playwright.auth";
import { budgetVerdict, readBudgets, type Tier } from "../../src/engine/perf/budgets";
import { readFileSync } from "node:fs";
import { drawStats, expect, test, worldReady } from "../support/fixtures";

/**
 * S301-AC5: the yard's draw calls and triangles against perf/budgets.json, headless (software WebGL), one cold load per
 * tier. Each count goes into the run summary as an annotation; above blockAbove times the limit fails the test, between
 * the limit and that is report-only. These are headless counts, not a real GPU's (S301-AC9 holds those).
 */

const PLACE = "practice-yard";
const budget = readBudgets(JSON.parse(readFileSync(new URL("../../perf/budgets.json", import.meta.url), "utf8"))).places[PLACE]!;

test.beforeEach(() => {
  test.skip(FAKE_API, "no gated server, so no signed-in root");
});

async function countAndJudge(page: import("@playwright/test").Page, info: import("@playwright/test").TestInfo, tier: Tier) {
  await page.goto("/");
  await worldReady(page);
  await expect(page.locator("canvas"), "the page chose the tier being counted").toHaveAttribute("data-tier", tier);
  await expect.poll(async () => (await drawStats(page))?.draws ?? 0, { message: "the yard has drawn" }).toBeGreaterThan(0);
  const stats = await drawStats(page);
  expect(stats, "the hook knows the numbers; unknown is never a pass").not.toBeNull();
  for (const [metric, kind, n] of [
    ["draws", "draw-calls", stats!.draws],
    ["triangles", "triangles", stats!.triangles],
  ] as const) {
    const limit = budget[metric][tier];
    info.annotations.push({ type: kind, description: `${PLACE} ${tier}: ${n} of ${limit} (headless count)` });
    const verdict = budgetVerdict(n, limit, budget.blockAbove);
    expect(verdict, `${tier} ${metric}: ${n} of ${limit}, blocks above ${limit * budget.blockAbove}`).not.toBe("block");
    expect(verdict).not.toBe("unknown");
  }
}

test("S301-AC5: practice-yard desktop draws and triangles", async ({ page }, info) => {
  await countAndJudge(page, info, "desktop");
});

test.describe("phone at 390 px", () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  test("S301-AC5: practice-yard phone draws and triangles", async ({ page }, info) => {
    await countAndJudge(page, info, "phone");
  });
});
