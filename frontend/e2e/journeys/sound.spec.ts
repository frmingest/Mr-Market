import type { Locator, Page } from "@playwright/test";
import { FAKE_API } from "../../playwright.auth";
import { expect, test } from "../support/fixtures";

/**
 * S315-AC1, AC2, AC5 and AC8 in a real browser. The browser's audio is counted, never heard: a small wrapper keeps
 * each AudioContext the page makes, so "not started" is a count of 0 and "silent" is a context that is suspended.
 */

test.beforeEach(async ({ page }) => {
  test.skip(FAKE_API, "no gated server, so no sign-in and no signed-in root");
  await page.addInitScript(() => {
    const made: AudioContext[] = [];
    (window as unknown as { audios: AudioContext[] }).audios = made;
    window.AudioContext = class extends AudioContext {
      constructor() {
        super();
        made.push(this);
      }
    };
  });
});

const audios = (page: Page) => page.evaluate(() => (window as unknown as { audios: AudioContext[] }).audios.map((a) => a.state));
const sound = (page: Page) => page.getByTestId("sound-button");

const see = (page: Page, state: "visible" | "hidden") =>
  page.evaluate((s) => {
    Object.defineProperty(document, "visibilityState", { configurable: true, get: () => s });
    document.dispatchEvent(new Event("visibilitychange"));
  }, state);

test("S315-AC1, S315-AC2: silent until asked; the button and M turn it on and off @phone", async ({ page, taps, isMobile }) => {
  const off = isMobile ? "Sound: off" : "Sound: off (M)";
  const on = isMobile ? "Sound: on" : "Sound: on (M)";
  await taps.coldLoad("/");
  await expect(sound(page)).toHaveText(off);
  expect(await audios(page), "no audio before a press").toEqual([]);
  await taps.click(sound(page), "sound on");
  await expect(sound(page)).toHaveText(on);
  await expect.poll(() => audios(page)).toEqual(["running"]);
  await taps.expectAtMost(1, "turn sound on");
  await page.keyboard.press("m");
  await expect(sound(page)).toHaveText(off);
  await expect(page.getByTestId("sound-line")).toHaveText("Sound off");
  await expect.poll(() => audios(page)).toEqual(["suspended"]);
  await page.keyboard.press("m");
  await expect(sound(page)).toHaveText(on);
  await page.keyboard.press("Control+m");
  await expect(sound(page), "a held Ctrl does nothing").toHaveText(on);
  await page.reload();
  await expect(sound(page), "not remembered").toHaveText(off);
  expect(await audios(page)).toEqual([]);
});

test("S315-AC5: a hidden page falls silent and goes on when he is back @phone", async ({ page, taps }) => {
  await taps.coldLoad("/");
  await sound(page).click();
  await expect.poll(() => audios(page)).toEqual(["running"]);
  await see(page, "hidden");
  await expect.poll(() => audios(page)).toEqual(["suspended"]);
  await see(page, "visible");
  await expect.poll(() => audios(page)).toEqual(["running"]);
  await expect(sound(page)).toHaveAttribute("aria-pressed", "true");
});

/** Each pair of boxes that are both on screen and lie over one another. */
async function covered(page: Page, others: Record<string, Locator>): Promise<string[]> {
  const mine = (await sound(page).boundingBox())!;
  const over: string[] = [];
  for (const [name, other] of Object.entries(others)) {
    if (!(await other.first().isVisible())) continue;
    const b = (await other.first().boundingBox())!;
    if (mine.x < b.x + b.width && b.x < mine.x + mine.width && mine.y < b.y + b.height && b.y < mine.y + mine.height) over.push(name);
  }
  return over;
}

test("S315-AC8: the button is reached by keyboard, 44 px or more, and covers nothing @phone", async ({ page, taps, isMobile }) => {
  await taps.coldLoad("/");
  const all = {
    plain: page.getByTestId("plain-view-button"),
    stick: page.getByTestId("touch-stick"),
    plate: page.getByTestId("knock-plate"),
    card: page.getByTestId("tower-card"),
    guide: page.locator(".guide-on"),
    slate: page.locator(".cart-slate"),
    menu: page.getByTestId("upload-menu"),
    signOut: page.getByRole("button", { name: "Sign out" }),
  };
  const box = (await sound(page).boundingBox())!;
  expect(box.width).toBeGreaterThanOrEqual(44);
  expect(box.height).toBeGreaterThanOrEqual(44);
  expect(await covered(page, all)).toEqual([]);
  await sound(page).focus();
  await page.keyboard.press("Enter");
  await expect(sound(page)).toHaveAttribute("aria-pressed", "true");
  // North up the path to a tower: the plate, then its card, with his slate still there.
  await page.keyboard.down("ArrowUp");
  await expect(all.plate).toBeVisible({ timeout: 30_000 });
  await page.keyboard.up("ArrowUp");
  expect(await covered(page, all), "the plate").toEqual([]);
  await page.keyboard.press("k");
  await expect(all.card).toBeVisible();
  expect(await covered(page, all), "the card and the slate").toEqual([]);
  if (isMobile) {
    await page.setViewportSize({ width: 844, height: 390 });
    expect(await covered(page, all), "a phone held sideways").toEqual([]);
  }
});
