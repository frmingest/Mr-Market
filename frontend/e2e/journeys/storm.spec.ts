import { FAKE_API } from "../../playwright.auth";
import { stormWords as W } from "../../src/data/words/storm";
import { drawStats, expect, figureAt, modelsState, test, towerCount, worldReady } from "../support/fixtures";
import { sampleAnswer, walkToBell } from "../support/walk";

/**
 * S111: the storm bell, against the built yard and the practice town. The bell stands at (4.4, 3) with a 1.2 by 0.8 m
 * footprint, so a walk east from the start and then north meets it.
 */

test.beforeEach(() => {
  test.skip(FAKE_API, "no gated server, so no signed-in root");
});

type Page = import("@playwright/test").Page;
const plate = (page: Page) => page.getByTestId("knock-plate");
const panel = (page: Page) => page.getByTestId("storm-panel");
const heading = (page: Page) => panel(page).getByRole("heading");
const press = (page: Page, name: string) => panel(page).getByRole("button", { name, exact: true }).click();
const loops = (page: Page) => page.evaluate(() => (window as unknown as { __mm: { activeLoops(): number | null } }).__mm.activeLoops());
const fell = (label: string) => W.fell.replace("{fall}", label);

async function plainView(page: Page) {
  await page.goto("/");
  await worldReady(page);
  await page.getByRole("button", { name: "Plain view" }).click();
}
const bellButton = (page: Page) => page.getByRole("button", { name: W.name, exact: true });

test.describe("desktop at 720 x 450", () => {
  test.use({ viewport: { width: 720, height: 450 } });

  test("S111-AC13, S111-AC2, S111-AC4, S111-AC6: ring the bell, choose a fall, read the walls, end the storm", async ({ page }) => {
    await page.goto("/");
    await worldReady(page);
    await expect.poll(() => modelsState(page), { timeout: 30_000 }).toBe("drawn");
    await expect(plate(page), "no plate at the start").toHaveCount(0);
    await walkToBell(page);
    const ring = plate(page).getByRole("button", { name: W.ringSpoken.replace("{name}", W.name) });
    await expect(ring).toHaveText("Ring it (K)");
    const towers = await towerCount(page);
    await page.keyboard.press("k");
    await expect(heading(page)).toHaveText(W.ask);
    await expect(heading(page)).toBeFocused();
    await expect(panel(page).locator("button[aria-pressed='true']"), "no fall is chosen for him").toHaveCount(0);
    const stood = await figureAt(page);
    const clear = (await loops(page))!;

    await press(page, "35%");
    await expect(heading(page)).toHaveText(fell("35%"));
    await expect.poll(() => loops(page), { message: "rain falls" }).toBe(clear + 1);
    await expect(panel(page)).toContainText(W.uneven);
    await expect(panel(page)).toContainText(W.nothing);
    const strong = panel(page).locator("details", { hasText: W.groups.strong });
    await expect(strong.locator("li").first()).toBeHidden();
    await strong.locator("summary").click();
    await expect(strong).toContainText("100.00 to 65.00 COIN");
    await press(page, "20%");
    await expect(heading(page), "another changes the storm at once").toHaveText(fell("20%"));
    await expect(strong).toContainText("100.00 to 80.00 COIN");

    await page.keyboard.down("ArrowLeft");
    await page.waitForTimeout(800);
    await page.keyboard.up("ArrowLeft");
    expect(await figureAt(page), "the hero stands still").toEqual(stood);
    expect(await towerCount(page)).toBe(towers);

    await page.keyboard.press("Escape");
    await expect(panel(page)).toHaveCount(0);
    await expect.poll(() => loops(page), { message: "the rain has stopped" }).toBe(clear);
    await expect(ring, "focus goes back").toBeFocused();
    await ring.click();
    await expect(heading(page), "a new ring starts clear").toHaveText(W.ask);
    await press(page, W.end);
    await expect(panel(page)).toHaveCount(0);
  });

  test("S111-AC3: under reduced motion no rain falls", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto("/");
    await worldReady(page);
    await walkToBell(page);
    await page.keyboard.press("k");
    await page.waitForTimeout(500);
    const clear = await drawStats(page);
    await press(page, "50%");
    await expect(heading(page)).toHaveText(fell("50%"));
    await page.waitForTimeout(500);
    // The loop count is always 0 here, so the draws say it: rain would be one more.
    expect(await drawStats(page), "nothing new is drawn").toEqual(clear);
  });
});

test("S111-AC4, S111-AC11: on a phone held sideways every group is in view", async ({ page }) => {
  await page.setViewportSize({ width: 844, height: 390 });
  await plainView(page);
  await bellButton(page).click();
  await press(page, "35%");
  await expect(panel(page).locator("summary")).toHaveCount(5);
  for (const group of await panel(page).locator("summary").all()) await expect(group).toBeInViewport({ ratio: 1 });
  await expect(panel(page).getByRole("button", { name: W.end })).toBeInViewport({ ratio: 1 });
});

for (const status of [404, 500]) {
  test(`S111-AC9: the prices answer ${status}: the storm and the walls show, with "No prices came"`, async ({ page, problems }) => {
    await page.route("**/api/storm", (r) => r.fulfill({ status, json: { error: "failed" } }));
    await plainView(page);
    await bellButton(page).click();
    await press(page, "35%");
    await expect(panel(page)).toContainText(W.noPrices);
    await expect(panel(page).locator("details")).not.toHaveCount(0);
    await expect(panel(page)).not.toContainText("COIN");
    // The browser's own line for the refused call, and the fixtures' for a 5xx, are expected; anything else fails.
    for (let i = problems.length - 1; i >= 0; i -= 1) if (/\/api\/storm|Failed to load resource: the server responded/.test(problems[i]!)) problems.splice(i, 1);
  });
}

test('S111-AC9: with no towers it says "No towers yet"', async ({ page }) => {
  await page.route("**/api/world", (r) => r.fulfill({ json: { ...sampleAnswer(), towers: [] } }));
  await plainView(page);
  await bellButton(page).click();
  await press(page, "20%");
  await expect(panel(page)).toContainText(W.noTowers);
});

test("S111-AC11: Plain view, keys and phone @phone", async ({ page, isMobile }) => {
  await plainView(page);
  await bellButton(page).focus();
  await page.keyboard.press("Enter");
  await expect(heading(page)).toBeFocused();
  await press(page, "35%");
  await expect(panel(page).getByRole("status")).toHaveText(fell("35%"));
  await expect(panel(page).locator("details")).not.toHaveCount(0);
  for (const target of await panel(page).locator("button, summary").all()) {
    const box = (await target.boundingBox())!;
    expect(Math.min(box.width, box.height), (await target.textContent()) ?? "").toBeGreaterThanOrEqual(44);
  }
  // Fixed words with the groups closed: what shows, without the numbers.
  const words = (await panel(page).innerText()).split(/\s+/).filter((w) => /[A-Za-z0-9]/.test(w) && !/^\d+$/.test(w));
  expect(words.length, words.join(" ")).toBeLessThanOrEqual(35);
  await expect(panel(page).getByRole("button", { name: W.end })).toBeInViewport();
  if (isMobile) {
    const box = (await panel(page).boundingBox())!;
    expect(box.y, "the lower half").toBeGreaterThanOrEqual(page.viewportSize()!.height / 2 - 1);
    await panel(page).locator("summary").first().tap();
    await expect(panel(page).getByRole("button", { name: W.end })).toBeInViewport();
  }
  await page.keyboard.press("Escape");
  await expect(panel(page)).toHaveCount(0);
  await expect(bellButton(page)).toBeFocused();
});
