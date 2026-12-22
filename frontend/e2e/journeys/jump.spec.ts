import type { Page } from "@playwright/test";
import { FAKE_API } from "../../playwright.auth";
import { expect, heightOf, refusePointerLock, test } from "../support/fixtures";

/**
 * S311-AC2 and S311-AC4 on desktop: a real Space lifts the hero and it lands, and Space on a focused button presses the
 * button instead. The height is read from the hook, never from pixels. CI's software GL draws few frames, so the exact
 * arc is the unit tests' (engine/move/jump.test.ts).
 */

test.beforeEach(({ isMobile }) => {
  test.skip(FAKE_API, "no gated server, so no sign-in and no signed-in root");
  test.skip(isMobile, "Space is a desktop key");
});

/** Records, after the app's own handler, whether each Space going down had its default stopped. */
const watchSpace = (page: Page) =>
  page.evaluate(() => {
    const w = window as unknown as { spaces: boolean[] };
    w.spaces = [];
    window.addEventListener("keydown", (e) => {
      if (e.code === "Space") w.spaces.push(e.defaultPrevented);
    });
  });
const spaces = (page: Page) => page.evaluate(() => (window as unknown as { spaces: boolean[] }).spaces);

test("S311-AC2: a real Space press lifts the hero and it lands; S311-AC4: its scroll is stopped", async ({ page, taps }) => {
  await taps.coldLoad("/");
  await watchSpace(page);
  expect(await heightOf(page)).toBe(0);
  // The jump lasts 14 frames or more at any frame rate (40 steps, 3 a frame at most), so a look each frame sees it.
  const rose = page.waitForFunction(() => ((window as unknown as { __mm: { height: () => number | null } }).__mm.height() ?? 0) > 0.1);
  await page.keyboard.press("Space");
  await rose;
  await expect.poll(() => heightOf(page), { message: "the hero lands" }).toBe(0);
  expect(await spaces(page)).toEqual([true]);
});

test("S311-AC4: Space on a focused button presses it and does not jump", async ({ page, taps }) => {
  await taps.coldLoad("/");
  await watchSpace(page);
  const button = page.getByRole("button", { name: "Plain view" });
  await button.focus();
  await page.keyboard.down("Space");
  await page.waitForTimeout(500);
  expect(await heightOf(page), "no jump while the button has Space").toBe(0);
  await page.keyboard.up("Space");
  await expect(page.locator("canvas"), "the button was pressed: the Plain view is open").toHaveCount(0);
  expect(await spaces(page)).toEqual([false]);
});

test("S311-AC4: a click on an open card's text keeps Space in the card; a click on the yard gives it back", async ({ page, taps }) => {
  // A capture that lands late lets every key go (S310-AC9), and would drop this test's Space.
  await refusePointerLock(page);
  await taps.coldLoad("/");
  await watchSpace(page);
  await page.getByRole("button", { name: "Weigh it" }).click();
  const panel = page.getByRole("dialog", { name: "Weigh his price" });
  await panel.getByRole("listitem").first().click();
  await expect(panel).toBeFocused();
  await page.keyboard.down("Space");
  await page.waitForTimeout(500);
  await page.keyboard.up("Space");
  expect(await heightOf(page), "no jump behind the card").toBe(0);
  await page.locator("canvas").click({ position: { x: 300, y: 600 } });
  const rose = page.waitForFunction(() => ((window as unknown as { __mm: { height: () => number | null } }).__mm.height() ?? 0) > 0.1);
  await page.keyboard.press("Space");
  await rose;
  expect(await spaces(page)).toEqual([false, true]);
});
