import { FAKE_API } from "../../playwright.auth";
import { drawStats, expect, figureAt, test } from "../support/fixtures";

/**
 * S301-AC13 and S301-AC2 (desktop), against the gated server and the built yard. Every project starts signed in.
 * Walking is proved by the hook's position, never by pixels: there is no teleport, so the test holds a key and reads.
 */

test.beforeEach(() => {
  test.skip(FAKE_API, "no gated server, so no sign-in and no signed-in root");
});

test("S301-AC13: signed in, the root opens the yard in 0 taps @phone", async ({ page, taps }) => {
  await taps.coldLoad("/");
  await taps.expectAtMost(0, "open the yard");
  await expect(page.getByRole("heading", { name: "Practice yard" })).toBeVisible();
  await expect(page.getByText("hello", { exact: false })).toHaveCount(0);
  await expect.poll(async () => (await drawStats(page))?.draws ?? 0, { message: "the yard draws" }).toBeGreaterThan(0);
  expect(await page.evaluate(() => (window as unknown as { __mm: { ready: boolean } }).__mm.ready), "the hook reports ready").toBe(true);
  expect(await page.evaluate(() => (window as unknown as { __mm: { place: string } }).__mm.place)).toBe("practice-yard");
  await expect(page.getByRole("main")).toHaveCount(1);
});

test("S301-AC2: an arrow key moves the hook's position", async ({ page, taps }) => {
  await taps.coldLoad("/");
  const start = await figureAt(page);
  expect(start, "the hook knows where the figure is").not.toBeNull();

  await page.keyboard.down("ArrowUp");
  await expect.poll(async () => (await figureAt(page))?.z ?? 99, { message: "up walks toward -z" }).toBeLessThan(start!.z - 0.5);
  await page.keyboard.up("ArrowUp");

  // After the key is let go the figure settles, and holding left then moves x.
  await expect
    .poll(async () => {
      const a = await figureAt(page);
      await page.waitForTimeout(300);
      const b = await figureAt(page);
      return a!.x === b!.x && a!.z === b!.z;
    }, { message: "released key, the figure stops" })
    .toBe(true);

  const mid = await figureAt(page);
  await page.keyboard.down("ArrowLeft");
  await expect.poll(async () => (await figureAt(page))?.x ?? 99, { message: "left walks toward -x" }).toBeLessThan(mid!.x - 0.5);
  await page.keyboard.up("ArrowLeft");
});

test("S312-AC3: a coarse touch screen at 390 x 844 gets the phone tier @phone", async ({ page, taps, isMobile }) => {
  test.skip(!isMobile, "phone project only");
  await taps.coldLoad("/");
  await expect(page.locator("canvas[data-tier='phone']")).toHaveCount(1);
});

test("S301-AC2: the stick moves the hook's position @phone", async ({ page, taps, isMobile }) => {
  test.skip(!isMobile, "the stick shows on the phone tier only");
  await taps.coldLoad("/");
  await expect(page.locator("canvas[data-tier='phone']"), "a coarse touch screen is the phone tier").toHaveCount(1);
  const stick = page.getByTestId("touch-stick");
  const box = (await stick.boundingBox())!;
  expect(box.width, "the stick is at least a 44 px target").toBeGreaterThanOrEqual(44);
  expect(box.height).toBeGreaterThanOrEqual(44);
  const cx = box.x + box.width / 2;
  const cy = box.y + box.height / 2;

  const start = await figureAt(page);
  expect(start).not.toBeNull();
  const cdp = await page.context().newCDPSession(page);
  const touch = (type: "touchStart" | "touchMove" | "touchEnd", y: number) =>
    cdp.send("Input.dispatchTouchEvent", { type, touchPoints: type === "touchEnd" ? [] : [{ x: cx, y, id: 1 }] });

  // Inside the dead zone nothing moves; past it the figure walks up (-z).
  await touch("touchStart", cy - 2);
  await page.waitForTimeout(400);
  const still = await figureAt(page);
  expect(Math.hypot(still!.x - start!.x, still!.z - start!.z), "inside the dead zone the figure stays").toBeLessThan(0.05);
  await touch("touchMove", cy - box.height / 2);
  await expect.poll(async () => (await figureAt(page))?.z ?? 99, { message: "the stick up walks toward -z" }).toBeLessThan(start!.z - 0.5);
  await touch("touchEnd", cy);
  await expect
    .poll(async () => {
      const a = await figureAt(page);
      await page.waitForTimeout(300);
      const b = await figureAt(page);
      return a!.x === b!.x && a!.z === b!.z;
    }, { message: "stick let go, the figure stops" })
    .toBe(true);
});

test("S301-AC8: the hook refuses writes", async ({ page, taps }) => {
  await taps.coldLoad("/");
  const result = await page.evaluate(() => {
    const w = window as unknown as { __mm: { ready: boolean; place: string } };
    try {
      w.__mm.ready = false;
      w.__mm.place = "elsewhere";
    } catch {
      /* strict mode refuses; either way the values must not change */
    }
    return { ready: w.__mm.ready, place: w.__mm.place };
  });
  expect(result).toEqual({ ready: true, place: "practice-yard" });
});
