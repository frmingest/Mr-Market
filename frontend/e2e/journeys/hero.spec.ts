import { FAKE_API } from "../../playwright.auth";
import { cartLook, expect, figureAt, modelsState, test, worldReady } from "../support/fixtures";

/**
 * S303-AC1 and S303-AC2 against the built yard: the hero model loads and is drawn, it walks with the keys, and its resting
 * loop is the only loop it adds to Mr Market's (S316-AC5) (none under reduced motion). The clip choice itself is unit-tested (heroClip.test.ts).
 */

test.beforeEach(() => {
  test.skip(FAKE_API, "no gated server, so no signed-in root");
});

const loops = (page: import("@playwright/test").Page) =>
  page.evaluate(() => (window as unknown as { __mm: { activeLoops(): number | null } }).__mm.activeLoops());

test("S303-AC1: the hero loads and is drawn, and it still walks", async ({ page }) => {
  await page.goto("/");
  await worldReady(page);
  await expect.poll(() => modelsState(page), { message: "the hero is drawn", timeout: 30_000 }).toBe("drawn");
  const start = await figureAt(page);
  await page.keyboard.down("ArrowUp");
  await expect.poll(async () => (await figureAt(page))?.z ?? 0, { message: "the hero walks north" }).toBeLessThan((start?.z ?? 0) - 1);
  await page.keyboard.up("ArrowUp");
});

test("S303-AC2: standing, the hero's resting clip is the one loop beside Mr Market's", async ({ page }) => {
  await page.goto("/");
  await worldReady(page);
  await expect.poll(() => modelsState(page), { timeout: 30_000 }).toBe("drawn");
  const his = ["asleep", "empty", "unreachable"].includes((await cartLook(page)) ?? "") ? 0 : 1; // he moves only where he stands
  await expect.poll(() => loops(page), { message: "the resting loop runs" }).toBe(1 + his);
});

test.describe("reduced motion", () => {
  test.use({ reducedMotion: "reduce" });
  test("S303-AC2: under reduced motion the resting hero is a still pose and the hook counts no loop", async ({ page }) => {
    await page.goto("/");
    await worldReady(page);
    await expect.poll(() => modelsState(page), { timeout: 30_000 }).toBe("drawn");
    await page.waitForTimeout(500);
    expect(await loops(page)).toBe(0);
  });
});
