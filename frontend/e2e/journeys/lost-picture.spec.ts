import { readFileSync } from "node:fs";
import type { Page } from "@playwright/test";
import { FAKE_API } from "../../playwright.auth";
import { cardState, expect, figureAt, modelsState, seedSave, test, viewOf, worldReady } from "../support/fixtures";

/** S312-AC6: the browser drops the 3D picture (WebGL's own WEBGL_lose_context asks for it), with and without giving it back. */

test.beforeEach(async ({ page, isMobile }) => {
  test.skip(FAKE_API, "no gated server, so no signed-in root");
  // Drawn in software in CI: at 1440 x 900 a slow runner walked the hero 0.43 m in 15 s. The phone project keeps its size.
  if (!isMobile) await page.setViewportSize({ width: 720, height: 450 });
});

type Losing = { __lose?: { loseContext(): void; restoreContext(): void } | null };

/** Drops the picture of the canvas now on the page. The browser never gives this one back unless `giveBack` asks. */
async function losePicture(page: Page): Promise<void> {
  await page.evaluate(() => {
    const w = window as unknown as Losing;
    w.__lose = document.querySelector("canvas")!.getContext("webgl2")!.getExtension("WEBGL_lose_context");
    w.__lose!.loseContext();
  });
}
const giveBack = (page: Page) => page.evaluate(() => (window as unknown as Losing).__lose!.restoreContext());
const pictureIsLost = (page: Page) => page.evaluate(() => document.querySelector("canvas")?.getContext("webgl2")?.isContextLost() ?? null);

test("S312-AC6: given back in time, the yard goes on in the same canvas", async ({ page, taps }) => {
  await taps.coldLoad("/");
  await expect.poll(() => modelsState(page)).toBe("drawn");
  const line = page.getByTestId("picture-lost");
  await expect(line).toBeEmpty();
  await page.evaluate(() => document.querySelector("canvas")!.setAttribute("data-first", "yes"));
  await losePicture(page);
  await expect(line).toHaveText("The picture stopped. Drawing it again.");
  await expect(line).toHaveAttribute("role", "status");
  await giveBack(page);
  await expect(line).toBeEmpty();
  await expect(page.locator("canvas[data-first]")).toHaveCount(1);
  expect(await pictureIsLost(page)).toBe(false);
});

test("S312-AC6: not given back, the yard is drawn afresh as it was; the third time the Plain view opens @phone", async ({ page, taps }) => {
  await taps.coldLoad("/");
  await expect.poll(() => modelsState(page)).toBe("drawn");
  // Walk a little, then turn the view, so "as it was" says something. Both at once walks a circle, too small on a slow machine.
  await page.keyboard.down("ArrowLeft");
  await expect.poll(async () => Math.abs((await figureAt(page))!.x)).toBeGreaterThan(0.5);
  await page.keyboard.up("ArrowLeft");
  await page.keyboard.down("e");
  await expect.poll(async () => Math.abs((await viewOf(page))!.yaw)).toBeGreaterThan(0.2);
  await page.keyboard.up("e");
  const line = page.getByTestId("picture-lost");
  for (let loss = 1; loss <= 2; loss++) {
    const was = { at: await figureAt(page), view: await viewOf(page) };
    await page.evaluate(() => document.querySelector("canvas")!.setAttribute("data-old", "yes"));
    await losePicture(page);
    await expect(line).not.toBeEmpty();
    await expect(page.locator("canvas:not([data-old])"), `fresh drawing ${loss}`).toHaveCount(1);
    await expect(line).toBeEmpty();
    expect(await pictureIsLost(page)).toBe(false);
    expect({ at: await figureAt(page), view: await viewOf(page) }).toEqual(was);
  }
  await losePicture(page);
  await expect(page.locator("canvas")).toHaveCount(0);
  await expect(page.getByRole("heading", { name: "Practice yard" })).toBeVisible();
  await expect(line, "it says why the Plain view opened").toHaveText("The 3D picture stopped. Reload to try again.");
  await page.reload();
  await expect(page.locator("canvas")).toHaveCount(1);
  await expect(line).toBeEmpty();
});

test("S312-AC6: opening the Plain view while the picture is lost, and coming back, draws the yard", async ({ page, taps }) => {
  await taps.coldLoad("/");
  await losePicture(page);
  await expect(page.getByTestId("picture-lost")).not.toBeEmpty();
  await page.keyboard.press("v");
  await expect(page.locator("canvas")).toHaveCount(0);
  await page.keyboard.press("v");
  await expect(page.locator("canvas")).toHaveCount(1);
  await expect(page.getByTestId("picture-lost")).toBeEmpty();
  expect(await pictureIsLost(page)).toBe(false);
});

test("S312-AC6: an open card stays as it was, with its answer, through a fresh drawing", async ({ page }) => {
  // The "What changed?" card, opened as in what-changed.spec.ts: a one-tower world marked real, and the card's route fulfilled.
  const sample = JSON.parse(readFileSync(new URL("../../../fixtures/worlds/sample-town.json", import.meta.url), "utf8"))["/world"];
  const tower = sample.towers.find((t: { mood: { value: string } }) => t.mood.value === "gloomy");
  const change = { tower: tower.id, was: "cheery", now: "gloomy", right: "fog", changed: null };
  await page.route("**/api/world", (route) => route.fulfill({ json: { ...sample, mode: "real", towers: [tower] } }));
  await page.route("**/api/what-changed**", (route) => route.fulfill({ json: { today: "2026-12-14", since: "2026-12-07", cards: [change] } }));
  await seedSave(page, "mm.lastLook", { day: "2026-12-07", slot: 0 });
  await page.goto("/?place=yard");
  await worldReady(page);
  await page.getByRole("button", { name: "Can't tell yet" }).click();
  const result = page.getByTestId("what-changed-result");
  await expect(result).toHaveText("Caught it: too foggy to tell.");

  await page.evaluate(() => document.querySelector("canvas")!.setAttribute("data-old", "yes"));
  await losePicture(page);
  await expect(page.getByTestId("picture-lost")).toBeVisible();
  await expect(page.locator("canvas:not([data-old])")).toHaveCount(1);
  await expect(page.getByTestId("picture-lost")).toBeEmpty();
  await expect(result).toHaveText("Caught it: too foggy to tell.");
  await expect(result, "the keyboard's place is kept").toBeFocused();
  expect(await cardState(page)).toBe("answered");
});

test("S312-AC6: a hidden page does not use up the wait", async ({ page, taps }) => {
  await taps.coldLoad("/");
  const setHidden = (hidden: boolean) =>
    page.evaluate((h) => {
      Object.defineProperty(document, "visibilityState", { value: h ? "hidden" : "visible", configurable: true });
      document.dispatchEvent(new Event("visibilitychange"));
    }, hidden);
  await page.evaluate(() => document.querySelector("canvas")!.setAttribute("data-old", "yes"));
  await setHidden(true);
  await losePicture(page);
  await expect(page.getByTestId("picture-lost")).not.toBeEmpty();
  // Longer than the 3 seconds a visible page waits.
  await page.waitForTimeout(4000);
  await expect(page.locator("canvas[data-old]"), "no fresh drawing while hidden").toHaveCount(1);
  await setHidden(false);
  await expect(page.locator("canvas:not([data-old])")).toHaveCount(1);
  await expect(page.getByTestId("picture-lost")).toBeEmpty();
});
