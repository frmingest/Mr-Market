import { FAKE_API } from "../../playwright.auth";
import { expect, seedSave, test, towerCount, worldReady } from "../support/fixtures";

/**
 * S201-AC27, AC16, AC19, AC20 and AC25: the newcomer's guide line and its Skip button in the yard (S201-T2).
 * Every project starts signed in, and the saved sign-in state holds no guide key, so every test starts as a newcomer.
 * Walking the steps, reloads mid-way and the request log are S201-T3; the tap rows are S201-T4.
 */

const KEY = "mm.guide";
const FIRST = "Walk up to a tower.";

test.beforeEach(() => {
  test.skip(FAKE_API, "no gated server, so no signed-in root");
});

const line = (page: import("@playwright/test").Page) => page.getByTestId("guide-line");
const skip = (page: import("@playwright/test").Page) => page.getByRole("button", { name: "Skip" });
const stored = (page: import("@playwright/test").Page) => page.evaluate((k) => localStorage.getItem(k), KEY);

test("S201-AC27: the bare address draws the named yard after 0 taps @phone", async ({ page, taps }) => {
  await taps.coldLoad("/");
  await taps.expectAtMost(0, "open the yard");
  await expect(page.getByRole("heading", { name: "Practice yard" })).toBeVisible();
  await expect.poll(() => towerCount(page), { message: "the yard drew the sample town" }).toBe(30);
});

test("S201-AC16: the first line shows within 10 s of scene ready, after 0 taps @phone", async ({ page, taps }) => {
  await taps.coldLoad("/"); // returns at the scene-ready mark (the hook's ready flag)
  const ready = Date.now();
  await expect(line(page)).toHaveText(FIRST, { timeout: 10_000 });
  expect(Date.now() - ready, "the first line came within 10 s of scene ready").toBeLessThanOrEqual(10_000);
  await taps.expectAtMost(0, "see the first guide line");
  await expect(skip(page)).toBeVisible();
  await expect(page.getByTestId("guide-line"), "one guide line, no second guide").toHaveCount(1);
  const top = (await page.getByTestId("guide").boundingBox())!;
  expect(top.y + top.height, "the line sits at the top of the screen").toBeLessThan(page.viewportSize()!.height / 4);
});

test("S201-AC19: one click or tap on Skip hides the guide for good in this browser @phone", async ({ page, taps, isMobile }) => {
  await taps.coldLoad("/");
  await expect(line(page)).toHaveText(FIRST);
  const towersBefore = await towerCount(page);
  if (isMobile) await taps.tap(skip(page), "skip the guide");
  else await taps.click(skip(page), "skip the guide");
  await taps.expectAtMost(1, "skip the guide");

  await expect(skip(page)).toHaveCount(0);
  await expect(line(page)).toHaveText("");
  expect(JSON.parse((await stored(page))!), "the one key says skipped").toMatchObject({ v: 1, skipped: true });
  // Nothing else changes: the yard, its towers and the Plain view control stay as they were.
  await expect(page.getByRole("heading", { name: "Practice yard" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Plain view" })).toBeVisible();
  expect(await towerCount(page)).toBe(towersBefore);

  await page.reload();
  await worldReady(page);
  await expect.poll(() => towerCount(page)).toBe(30);
  await expect(skip(page), "still skipped after a reload").toHaveCount(0);
  await expect(line(page)).toHaveText("");
});

test("S201-AC19: tabbing to Skip and pressing Enter hides the guide for good", async ({ page, taps }) => {
  await taps.coldLoad("/");
  await expect(skip(page)).toBeVisible();
  for (let i = 0; i < 10 && !(await skip(page).evaluate((b) => b === document.activeElement)); i++) {
    await page.keyboard.press("Tab");
  }
  await expect(skip(page), "Tab reaches Skip").toBeFocused();
  await taps.press("Enter", "skip the guide");
  await taps.expectAtMost(1, "skip the guide by keys");
  await expect(skip(page)).toHaveCount(0);
  await expect(page.getByTestId("guide"), "the keyboard keeps its place: focus is not dropped to the page").toBeFocused();
  await expect(line(page)).toHaveText("");

  await page.reload();
  await worldReady(page);
  await expect.poll(() => towerCount(page)).toBe(30);
  await expect(skip(page), "still skipped after a reload").toHaveCount(0);
});

test("S201-AC20: E, Q, R, F, Esc, Space, Enter and the arrows do not skip", async ({ page, taps }) => {
  await taps.coldLoad("/");
  await expect(skip(page)).toBeVisible();
  await page.locator("body").focus();
  for (const key of ["e", "q", "r", "f", "Escape", "Space", "Enter", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"]) {
    await expect(skip(page), "Skip is not focused").not.toBeFocused();
    await page.keyboard.press(key);
  }
  // A key may walk the figure next to a tower and so change the line; it never skips.
  await expect(skip(page), "the guide is still there").toBeVisible();
  await expect(line(page)).not.toHaveText("");
  const raw = await stored(page);
  if (raw !== null) expect(JSON.parse(raw)).toMatchObject({ skipped: false });
});

test.describe("reduced motion and a screen reader", () => {
  test.use({ reducedMotion: "reduce" });

  test("S201-AC25: the line is a polite live region that does not move; Skip is a named button with visible focus", async ({ page, taps }) => {
    await taps.coldLoad("/");
    await expect(line(page)).toHaveText(FIRST);
    const region = page.getByRole("status").filter({ hasText: FIRST });
    await expect(region, "one live region says the line").toHaveCount(1);
    await expect(region).toHaveAttribute("aria-live", "polite");

    // Nothing on the guide animates or transitions: the line swaps text in place.
    const motion = await page.getByTestId("guide").evaluate((el) => {
      const all = [el, ...Array.from(el.querySelectorAll("*"))];
      return {
        animations: all.reduce((n, e) => n + e.getAnimations().length, 0),
        transitions: all.map((e) => getComputedStyle(e).transitionDuration).filter((d) => d.split(",").some((t) => parseFloat(t) > 0)),
      };
    });
    expect(motion).toEqual({ animations: 0, transitions: [] });

    await expect(skip(page)).toHaveAccessibleDescription(FIRST);
    for (let i = 0; i < 10 && !(await skip(page).evaluate((b) => b === document.activeElement)); i++) {
      await page.keyboard.press("Tab");
    }
    await expect(skip(page)).toBeFocused();
    const outline = await skip(page).evaluate((b) => getComputedStyle(b).outlineStyle);
    expect(outline, "focus on Skip is visible").not.toBe("none");
    const box = (await skip(page).boundingBox())!;
    expect(box.width, "Skip is at least a 44 px target").toBeGreaterThanOrEqual(44);
    expect(box.height).toBeGreaterThanOrEqual(44);
  });
});

/** Words a person sees on the page: the visible text, split on spaces. Text drawn in the 3D canvas is not counted. */
async function visibleWords(page: import("@playwright/test").Page): Promise<string[]> {
  return (await page.locator("body").innerText()).split(/\s+/).filter((w) => w.length > 0);
}

test("S201-AC23: the guide adds 6 words or fewer to the cold-load yard @phone", async ({ page, browser }, info) => {
  await page.goto("/");
  await worldReady(page);
  await expect(line(page)).toHaveText(FIRST);
  await expect.poll(() => towerCount(page)).toBe(30);
  const withGuide = await visibleWords(page);

  // The same yard for a browser that skipped the guide: a fresh context with the skip saved, same sign-in.
  const other = await browser.newContext({ storageState: await page.context().storageState(), viewport: page.viewportSize(), hasTouch: info.project.use.hasTouch, isMobile: info.project.use.isMobile });
  const plain = await other.newPage();
  await seedSave(plain, KEY, { v: 1, done: [], skipped: true });
  await plain.goto("/");
  await worldReady(plain);
  await expect.poll(() => towerCount(plain)).toBe(30);
  await expect(plain.getByRole("button", { name: "Skip" })).toHaveCount(0);
  const without = await visibleWords(plain);
  await other.close();

  const added = withGuide.length - without.length;
  info.annotations.push({ type: "words", description: `cold-load yard: ${withGuide.length} words with the guide, ${without.length} without` });
  expect(added, `the guide added: ${withGuide.join(" ")}`).toBeLessThanOrEqual(6);
  expect(added, "the guide's line and Skip are counted").toBeGreaterThan(0);
});
