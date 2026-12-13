import { FAKE_API } from "../../playwright.auth";
import { expect, figureAt, test, viewOf } from "../support/fixtures";

/**
 * S304-AC4, AC5, AC7 and AC8 on desktop, by keys alone (the wheel button is S304-T4). The view and the walk are read
 * from the hook, never from pixels; the hook is read-only, so the test turns the view the way a player does.
 */

test.beforeEach(({ isMobile }) => {
  test.skip(FAKE_API, "no gated server, so no sign-in and no signed-in root");
  test.skip(isMobile, "desktop keys; the phone's view is S304-T5");
});

test("S304-AC8: a fresh visit starts behind the hero at 50 degrees and the fit distance", async ({ page, taps }) => {
  await taps.coldLoad("/");
  expect(await viewOf(page)).toEqual({ yaw: 0, pitch: 50, zoom: 1 });
  await page.keyboard.down("KeyQ");
  await expect.poll(async () => (await viewOf(page))?.yaw ?? 0, { message: "Q turns the view" }).toBeGreaterThan(20);
  await page.keyboard.up("KeyQ");
  await page.reload();
  await expect.poll(async () => await viewOf(page), { message: "a reload starts behind the hero again" }).toEqual({ yaw: 0, pitch: 50, zoom: 1 });
});

test("S304-AC5: Q and E turn, R and F tilt within 20 to 70, and the view stays when the key is let go", async ({ page, taps }) => {
  await taps.coldLoad("/");
  await page.keyboard.down("KeyE");
  await expect.poll(async () => (await viewOf(page))?.yaw ?? 0, { message: "E turns the view right" }).toBeLessThan(-30);
  await page.keyboard.up("KeyE");
  const held = (await viewOf(page))!;
  await page.waitForTimeout(300);
  expect((await viewOf(page))!.yaw, "no glide after release").toBe(held.yaw);

  await page.keyboard.down("KeyF");
  await expect.poll(async () => (await viewOf(page))?.pitch ?? 0, { message: "F lowers the camera to 20" }).toBe(20);
  await page.keyboard.up("KeyF");
  await page.keyboard.down("KeyR");
  await expect.poll(async () => (await viewOf(page))?.pitch ?? 0, { message: "R raises the camera to 70" }).toBe(70);
  await page.keyboard.up("KeyR");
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
