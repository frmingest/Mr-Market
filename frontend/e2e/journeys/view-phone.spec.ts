import { FAKE_API } from "../../playwright.auth";
import { expect, figureAt, test, viewOf } from "../support/fixtures";

/**
 * S310-AC5, AC6 (pinch), AC7 (start distance) and S304-AC10 on the phone tier: a 390 x 844 touch screen. Touches go through the browser's own
 * touch input (CDP), so the page sees real pointer events; the view and the walk are read from the read-only hook.
 */

test.beforeEach(({ isMobile }) => {
  test.skip(FAKE_API, "no gated server, so no sign-in and no signed-in root");
  test.skip(!isMobile, "phone project only");
});

type Point = { x: number; y: number; id: number };

test("S310-AC5: a phone finger turns the view while the stick walks under another @phone", async ({ page, taps }) => {
  await taps.coldLoad("/");
  await expect(page.locator("canvas[data-tier='phone']")).toHaveCount(1);
  const stick = (await page.getByTestId("touch-stick").boundingBox())!;
  const sx = stick.x + stick.width / 2;
  const sy = stick.y + stick.height / 2;
  const cdp = await page.context().newCDPSession(page);
  const send = (type: "touchStart" | "touchMove" | "touchEnd", touchPoints: Point[]) => cdp.send("Input.dispatchTouchEvent", { type, touchPoints });

  const start = (await figureAt(page))!;
  // Finger 1 pushes the stick up; finger 2 lands on the open yard above and drags right.
  const yard = { x: 195, y: 300 };
  await send("touchStart", [{ x: sx, y: sy, id: 1 }]);
  await send("touchMove", [{ x: sx, y: sy - stick.height / 2, id: 1 }]);
  await send("touchStart", [
    { x: sx, y: sy - stick.height / 2, id: 1 },
    { x: yard.x, y: yard.y, id: 2 },
  ]);
  for (let i = 1; i <= 5; i++) {
    await send("touchMove", [
      { x: sx, y: sy - stick.height / 2, id: 1 },
      { x: yard.x + i * 20, y: yard.y, id: 2 },
    ]);
  }
  await expect.poll(async () => (await viewOf(page))?.yaw ?? 0, { message: "a 100 px drag right turns the view by -30" }).toBeCloseTo((-30 * Math.PI) / 180, 5);
  await expect
    .poll(async () => {
      const p = (await figureAt(page))!;
      return Math.hypot(p.x - start.x, p.z - start.z);
    }, { message: "the stick keeps walking at the same time" })
    .toBeGreaterThan(0.5);
  await send("touchEnd", []);
  expect(await page.evaluate(() => [window.scrollX, window.scrollY]), "the page does not scroll").toEqual([0, 0]);
});

test("S310-AC6: two fingers pinching apart on the yard come closer @phone", async ({ page, taps }) => {
  await taps.coldLoad("/");
  const cdp = await page.context().newCDPSession(page);
  const send = (type: "touchStart" | "touchMove" | "touchEnd", touchPoints: Point[]) => cdp.send("Input.dispatchTouchEvent", { type, touchPoints });
  await send("touchStart", [{ x: 145, y: 300, id: 1 }]);
  await send("touchStart", [
    { x: 145, y: 300, id: 1 },
    { x: 245, y: 300, id: 2 },
  ]);
  await send("touchMove", [
    { x: 145, y: 300, id: 1 },
    { x: 255, y: 300, id: 2 },
  ]);
  await send("touchEnd", []);
  // The tall screen starts at 11 m (S310-AC7): 100 px apart to 110 px comes to 11 / 1.1 = 10 m.
  await expect.poll(async () => (await viewOf(page))?.distance ?? 0, { message: "100 px apart to 110 px: 11 m / 1.1" }).toBeCloseTo(10, 5);
  expect((await viewOf(page))!.yaw, "a pinch does not turn the view").toBe(0);
});

test("S310-AC7: a 390 x 844 phone starts at 11 m @phone", async ({ page, taps }) => {
  await taps.coldLoad("/");
  expect(await viewOf(page)).toEqual({ yaw: 0, pitch: 0.45, distance: 11 });
});

test("S304-AC10: the hint names the view in the tier's words @phone", async ({ page, taps, isMobile }) => {
  await taps.coldLoad("/");
  const hint = page.locator(".world-hint");
  await expect(hint).toContainText("Walk with the arrow keys or the stick.");
  await expect(hint).toContainText(isMobile ? "Drag the yard to look around. Pinch to come closer." : "Hold the wheel and drag");
});
