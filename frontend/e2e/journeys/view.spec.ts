import { FAKE_API } from "../../playwright.auth";
import { expect, figureAt, test, viewOf } from "../support/fixtures";

/**
 * S304-AC4, AC5, AC7 and S308-AC1 (the start view) on desktop, by keys alone (the wheel button is S304-T4). The view and the walk are read
 * from the hook, never from pixels; the hook is read-only, so the test turns the view the way a player does.
 */

test.beforeEach(({ isMobile }) => {
  test.skip(FAKE_API, "no gated server, so no sign-in and no signed-in root");
  test.skip(isMobile, "desktop keys; the phone's view is S304-T5");
});

test("S308-AC1: a fresh visit starts behind the hero at 20 degrees and 1.2 times the fit distance", async ({ page, taps }) => {
  await taps.coldLoad("/");
  expect(await viewOf(page)).toEqual({ yaw: 0, pitch: 20, zoom: 1.2 });
  await page.keyboard.down("KeyQ");
  await expect.poll(async () => (await viewOf(page))?.yaw ?? 0, { message: "Q turns the view" }).toBeGreaterThan(20);
  await page.keyboard.up("KeyQ");
  await page.reload();
  await expect.poll(async () => await viewOf(page), { message: "a reload starts behind the hero again" }).toEqual({ yaw: 0, pitch: 20, zoom: 1.2 });
});

test("S304-AC5: Q and E turn, R and F tilt within 20 to 70, and the view stays when the key is let go", async ({ page, taps }) => {
  await taps.coldLoad("/");
  await page.keyboard.down("KeyE");
  await expect.poll(async () => (await viewOf(page))?.yaw ?? 0, { message: "E turns the view right" }).toBeLessThan(-30);
  await page.keyboard.up("KeyE");
  const held = (await viewOf(page))!;
  await page.waitForTimeout(300);
  expect((await viewOf(page))!.yaw, "no glide after release").toBe(held.yaw);

  // The start view is already at the lowest tilt (S308-AC1): raise it to the top, then lower it back.
  await page.keyboard.down("KeyR");
  await expect.poll(async () => (await viewOf(page))?.pitch ?? 0, { message: "R raises the camera to 70" }).toBe(70);
  await page.keyboard.up("KeyR");
  await page.keyboard.down("KeyF");
  await expect.poll(async () => (await viewOf(page))?.pitch ?? 0, { message: "F lowers the camera to 20" }).toBe(20);
  await page.keyboard.up("KeyF");
  expect(await page.evaluate(() => window.scrollY), "the page does not scroll").toBe(0);
});

test("S304-AC7: + and - move the camera between 0.6 and 1.6 times the fit distance", async ({ page, taps }) => {
  await taps.coldLoad("/");
  await page.keyboard.down("Minus");
  await expect.poll(async () => (await viewOf(page))?.zoom ?? 0, { message: "- steps back to 1.6" }).toBe(1.6);
  await page.keyboard.up("Minus");
  await page.keyboard.down("Equal");
  await expect.poll(async () => (await viewOf(page))?.zoom ?? 0, { message: "+ comes closer to 0.6" }).toBe(0.6);
  await page.keyboard.up("Equal");
});

test("S304-AC4: after turning the view, up walks away from the camera", async ({ page, taps }) => {
  await taps.coldLoad("/");
  // A quarter turn right: the camera swings to the hero's -x side, so away from it is +x.
  await page.keyboard.down("KeyE");
  await expect.poll(async () => (await viewOf(page))?.yaw ?? 0, { message: "E turns the view a quarter" }).toBeLessThan(-80);
  await page.keyboard.up("KeyE");
  const yaw = ((await viewOf(page))!.yaw * Math.PI) / 180;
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

test.describe("desktop at 720 x 450", () => {
  // Same 16:10 shape as 1440 x 900, a quarter of the pixels: software WebGL on the CI runner pays per pixel, and with
  // the town in the start view (S308-AC1) this drag test ran past 90 s at full size.
  test.use({ viewport: { width: 720, height: 450 } });
  test("S304-AC5: holding the wheel button and dragging turns and tilts the view; the page does not scroll", async ({ page, taps }) => {
    await taps.coldLoad("/");
    const m = await canvasMiddle(page);
    await page.mouse.move(m.x, m.y);
    await page.mouse.down({ button: "middle" });
    await page.mouse.move(m.x + 100, m.y, { steps: 5 });
    await expect.poll(async () => (await viewOf(page))?.yaw ?? 0, { message: "a drag right swings the camera left: yaw -30" }).toBeCloseTo(-30, 5);
    await page.mouse.move(m.x + 100, m.y + 50, { steps: 5 });
    await expect.poll(async () => (await viewOf(page))?.pitch ?? 0, { message: "a drag down raises the camera: pitch 30" }).toBeCloseTo(30, 5);
    // And back the other way: left and up undo it.
    await page.mouse.move(m.x, m.y, { steps: 5 });
    await expect.poll(async () => await viewOf(page), { message: "a drag left and up turns and tilts back" }).toEqual(
      expect.objectContaining({ pitch: expect.closeTo(20, 5), yaw: expect.closeTo(0, 5) }),
    );
    await page.mouse.up({ button: "middle" });
    const held = (await viewOf(page))!;

    // Released: moving the mouse no longer turns the view, and it stays where it was left.
    await page.mouse.move(m.x - 200, m.y - 100, { steps: 5 });
    await page.waitForTimeout(200);
    expect(await viewOf(page), "the view stays where it was left").toEqual(held);
    expect(await page.evaluate(() => [window.scrollX, window.scrollY]), "the page does not scroll").toEqual([0, 0]);

    // A plain left drag is not the view's.
    await page.mouse.down();
    await page.mouse.move(m.x + 100, m.y, { steps: 5 });
    await page.mouse.up();
    expect(await viewOf(page)).toEqual(held);
  });
});

test("S304-AC7: scrolling the wheel comes closer (up) or steps back (down), and the page does not scroll", async ({ page, taps }) => {
  await taps.coldLoad("/");
  const m = await canvasMiddle(page);
  await page.mouse.move(m.x, m.y);
  await page.mouse.wheel(0, -100);
  await expect.poll(async () => (await viewOf(page))?.zoom ?? 1, { message: "scroll up comes closer by 10 % from the start view's 1.2" }).toBeCloseTo(1.2 / 1.1, 5);
  await page.mouse.wheel(0, 5000);
  await expect.poll(async () => (await viewOf(page))?.zoom ?? 1, { message: "a long scroll down stops at 1.6" }).toBe(1.6);
  expect(await page.evaluate(() => [window.scrollX, window.scrollY]), "the page does not scroll").toEqual([0, 0]);
});

test("S304-AC10: on desktop the hint names the wheel and the view keys", async ({ page, taps }) => {
  await taps.coldLoad("/");
  await expect(page.locator(".world-hint")).toContainText("Hold the wheel and drag to look around (Q, E, R, F). Scroll to come closer (+, -).");
});
