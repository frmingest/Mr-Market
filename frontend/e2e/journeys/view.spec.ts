import { FAKE_API } from "../../playwright.auth";
import { expect, figureAt, refusePointerLock, test, viewOf } from "../support/fixtures";

/**
 * S310-AC3, AC5, AC6, AC7, AC10 and S304-AC4 on desktop, by mouse, keys and the wheel. The view (radians and metres) and the walk are read
 * from the hook, never from pixels; the hook is read-only, so the test turns the view the way a player does.
 */

test.beforeEach(({ isMobile }) => {
  test.skip(FAKE_API, "no gated server, so no sign-in and no signed-in root");
  test.skip(isMobile, "desktop keys; the phone's view is S304-T5");
});

const START = { yaw: 0, pitch: 0.45, distance: 7 };

test("S310-AC7: a visit starts behind the hero at 0.45 rad and 7 m, and a reload starts there again", async ({ page, taps }) => {
  await taps.coldLoad("/");
  expect(await viewOf(page)).toEqual(START);
  await page.keyboard.down("KeyQ");
  await expect.poll(async () => (await viewOf(page))?.yaw ?? 0, { message: "Q turns the view" }).toBeGreaterThan(0.3);
  await page.keyboard.up("KeyQ");
  await page.reload();
  await expect.poll(async () => await viewOf(page), { message: "a reload starts behind the hero again" }).toEqual(START);
});

test("S310-AC5: Q and E turn, R and F tilt within -1.4 to 1.25, and the view stays when the key is let go", async ({ page, taps }) => {
  await taps.coldLoad("/");
  await page.keyboard.down("KeyE");
  await expect.poll(async () => (await viewOf(page))?.yaw ?? 0, { message: "E turns the view right" }).toBeLessThan(-0.5);
  await page.keyboard.up("KeyE");
  const held = (await viewOf(page))!;
  await page.waitForTimeout(300);
  expect((await viewOf(page))!.yaw, "no glide after release").toBe(held.yaw);

  await page.keyboard.down("KeyR");
  await expect.poll(async () => (await viewOf(page))?.pitch ?? 0, { message: "R raises the camera to 1.25" }).toBe(1.25);
  await page.keyboard.up("KeyR");
  await page.keyboard.down("KeyF");
  await expect.poll(async () => (await viewOf(page))?.pitch ?? 0, { message: "F tilts the view up to -1.4", timeout: 15_000 }).toBe(-1.4);
  await page.keyboard.up("KeyF");
  expect(await page.evaluate(() => window.scrollY), "the page does not scroll").toBe(0);
});

test("S310-AC13: + and - move the camera between 3 and 11 m", async ({ page, taps }) => {
  await taps.coldLoad("/");
  await page.keyboard.down("Minus");
  await expect.poll(async () => (await viewOf(page))?.distance ?? 0, { message: "- steps back to 11" }).toBe(11);
  await page.keyboard.up("Minus");
  await page.keyboard.down("Equal");
  await expect.poll(async () => (await viewOf(page))?.distance ?? 0, { message: "+ comes closer to 3" }).toBe(3);
  await page.keyboard.up("Equal");
});

test("S304-AC4: after turning the view, up walks away from the camera", async ({ page, taps }) => {
  await taps.coldLoad("/");
  // A quarter turn right: the camera swings to the hero's -x side, so away from it is +x.
  await page.keyboard.down("KeyE");
  await expect.poll(async () => (await viewOf(page))?.yaw ?? 0, { message: "E turns the view a quarter" }).toBeLessThan(-1.4);
  await page.keyboard.up("KeyE");
  const yaw = (await viewOf(page))!.yaw;
  const start = (await figureAt(page))!;
  await page.keyboard.down("ArrowUp");
  await expect
    .poll(
      async () => {
        const p = (await figureAt(page))!;
        // distance walked along "away from the camera", which is (-sin yaw, -cos yaw)
        return (p.x - start.x) * -Math.sin(yaw) + (p.z - start.z) * -Math.cos(yaw);
      },
      { message: "up walks away from the camera" },
    )
    .toBeGreaterThan(0.5);
  await page.keyboard.up("ArrowUp");
  const end = (await figureAt(page))!;
  const across = (end.x - start.x) * Math.cos(yaw) + (end.z - start.z) * -Math.sin(yaw);
  expect(Math.abs(across), "and not sideways").toBeLessThan(0.2);
});

/** The middle of the yard's canvas, where a mouse lands on the 3D view and on no button or line. */
async function canvasMiddle(page: import("@playwright/test").Page): Promise<{ x: number; y: number }> {
  const box = (await page.locator("canvas").first().boundingBox())!;
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
}

test("S310-AC13: a wheel notch moves the camera 0.8 m whatever its size, within 3 to 11, and the page does not scroll", async ({ page, taps }) => {
  await taps.coldLoad("/");
  const m = await canvasMiddle(page);
  await page.mouse.move(m.x, m.y);
  await page.mouse.wheel(0, -100);
  await expect.poll(async () => (await viewOf(page))?.distance ?? 0, { message: "a notch up comes 0.8 m closer" }).toBeCloseTo(6.2, 5);
  await page.mouse.wheel(0, -1);
  await expect.poll(async () => (await viewOf(page))?.distance ?? 0, { message: "a tiny notch moves the same 0.8 m" }).toBeCloseTo(5.4, 5);
  for (let i = 0; i < 10; i++) await page.mouse.wheel(0, 5000);
  await expect.poll(async () => (await viewOf(page))?.distance ?? 0, { message: "notches down stop at 11" }).toBe(11);
  expect(await page.evaluate(() => [window.scrollX, window.scrollY]), "the page does not scroll").toEqual([0, 0]);
});

test("S310-AC10: on desktop the hint says click to look, Esc, and the view keys", async ({ page, taps }) => {
  await taps.coldLoad("/");
  await expect(page.locator(".world-hint")).toContainText("Click to look around (Q, E, R, F); Esc lets go. Scroll to come closer (+, -).");
});

test.describe("desktop at 720 x 450", () => {
  // Same 16:10 shape as 1440 x 900, a quarter of the pixels: software WebGL on the CI runner pays per pixel.
  test.use({ viewport: { width: 720, height: 450 } });

  test("S310-AC3: a left click on the yard captures the mouse", async ({ page, taps }) => {
    await taps.coldLoad("/");
    const m = await canvasMiddle(page);
    await page.mouse.click(m.x, m.y);
    await expect.poll(() => page.evaluate(() => document.pointerLockElement?.tagName ?? null), { message: "the canvas holds the mouse" }).toBe("CANVAS");
  });

  test("S310-AC3: a left drag looks when the lock is refused, 0.0025 rad a pixel; released, the mouse moves nothing", async ({ page, taps }) => {
    await refusePointerLock(page);
    await taps.coldLoad("/");
    const m = await canvasMiddle(page);
    await page.mouse.move(m.x, m.y);
    await page.mouse.down();
    await page.mouse.move(m.x + 100, m.y + 40, { steps: 5 });
    await expect.poll(async () => (await viewOf(page))?.yaw ?? 0, { message: "a drag right turns the view right: yaw -0.25" }).toBeCloseTo(-0.25, 5);
    expect((await viewOf(page))!.pitch, "a drag down raises the camera").toBeCloseTo(0.55, 5);
    await page.mouse.up();
    const held = (await viewOf(page))!;
    await page.mouse.move(m.x - 200, m.y - 100, { steps: 5 });
    await page.waitForTimeout(200);
    expect(await viewOf(page), "the view stays where it was left").toEqual(held);
    expect(await page.evaluate(() => document.pointerLockElement), "nothing holds the mouse").toBeNull();
  });

  test("S310-AC3: the middle button no longer turns the view", async ({ page, taps }) => {
    await taps.coldLoad("/");
    const m = await canvasMiddle(page);
    await page.mouse.move(m.x, m.y);
    await page.mouse.down({ button: "middle" });
    await page.mouse.move(m.x + 100, m.y + 50, { steps: 5 });
    await page.mouse.up({ button: "middle" });
    await page.waitForTimeout(200);
    expect(await viewOf(page)).toEqual(START);
  });

  test("S310-AC3: a click on a HUD button captures nothing", async ({ page, taps }) => {
    await taps.coldLoad("/");
    await page.getByTestId("plain-view-button").click();
    await page.waitForTimeout(200);
    expect(await page.evaluate(() => document.pointerLockElement), "nothing holds the mouse").toBeNull();
    expect(await viewOf(page)).toEqual(START);
  });
});
