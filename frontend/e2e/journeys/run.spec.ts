import { FAKE_API } from "../../playwright.auth";
import { expect, figureAt, test, viewOf } from "../support/fixtures";

/**
 * S310-AC1, S310-AC9 and S311-AC6 on desktop: Shift held runs, keys let go when the window does, and the canvas
 * name names the run and the jump. The walk is read from the hook's
 * position, never from pixels. CI's software GL drops frame time past the mover's step cap, so this checks the
 * ratio of two equal holds; the exact speeds are the unit tests' (engine/move/run.test.ts).
 */

test.beforeEach(({ isMobile }) => {
  test.skip(FAKE_API, "no gated server, so no sign-in and no signed-in root");
  test.skip(isMobile, "Shift is a desktop key");
});

const HOLD_MS = 1000;

test("S310-AC1: a run covers at least 1.2 times a walk's ground in a second", async ({ page, taps }) => {
  await taps.coldLoad("/");
  // A low view takes in the whole town, which slows software GL's frames past the mover's step cap and makes the two
  // holds uneven. Looking down from the highest tilt draws the least.
  await page.keyboard.down("KeyR");
  await expect.poll(async () => (await viewOf(page))?.pitch ?? 0, { message: "R raises the camera to 1.25 rad" }).toBe(1.25);
  await page.keyboard.up("KeyR");
  const start = (await figureAt(page))!;

  await page.keyboard.down("ArrowLeft");
  await page.waitForTimeout(HOLD_MS);
  await page.keyboard.up("ArrowLeft");
  await page.waitForTimeout(400); // settle: the walk stops on the first step after
  const walked = (await figureAt(page))!;

  await page.keyboard.down("Shift");
  await page.keyboard.down("ArrowRight");
  await page.waitForTimeout(HOLD_MS);
  await page.keyboard.up("ArrowRight");
  await page.keyboard.up("Shift");
  await page.waitForTimeout(400);
  const ran = (await figureAt(page))!;

  const walk = start.x - walked.x;
  const runDist = ran.x - walked.x;
  test.info().annotations.push({ type: "run", description: `walk ${walk.toFixed(2)} m, run ${runDist.toFixed(2)} m in ${HOLD_MS} ms each` });
  expect(walk, "the walk moved").toBeGreaterThan(0.2);
  expect(runDist / walk, "a run covers more ground").toBeGreaterThanOrEqual(1.2);
});

for (const event of ["blur", "contextmenu", "pointerlockchange", "hidden tab"] as const) {
  test(`S310-AC9: a key held, then a ${event}, stands the hero`, async ({ page, taps }) => {
    await taps.coldLoad("/");
    const start = (await figureAt(page))!;
    await page.keyboard.down("ArrowLeft");
    await expect.poll(async () => start.x - (await figureAt(page))!.x, { message: "the held key walks" }).toBeGreaterThan(0.1);
    await page.evaluate((name) => {
      if (name === "hidden tab") {
        Object.defineProperty(document, "visibilityState", { configurable: true, get: () => "hidden" });
        document.dispatchEvent(new Event("visibilitychange"));
      } else if (name === "pointerlockchange") document.dispatchEvent(new Event(name));
      else window.dispatchEvent(new Event(name));
    }, event);
    const stood = (await figureAt(page))!;
    await page.waitForTimeout(400);
    const later = (await figureAt(page))!;
    await page.keyboard.up("ArrowLeft");
    expect(Math.abs(later.x - stood.x), "the hero stands with the key still down").toBeLessThan(0.05);
  });
}

test("S311-AC6: on desktop the canvas name ends with the run and the jump, and the visible hint names neither", async ({ page, taps }) => {
  await taps.coldLoad("/");
  await expect(page.locator("canvas")).toHaveAttribute("aria-label", /Hold Shift to run\. Press Space to jump\.$/);
  await expect(page.locator(".world-hint")).not.toContainText(/Shift|Space/);
});
