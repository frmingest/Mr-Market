import { FAKE_API } from "../../playwright.auth";
import { expect, test, worldReady } from "../support/fixtures";

/**
 * S301-AC14 (access, errors, reduced motion, CSP) and S301-AC15 (the Plain view from the yard), against the gated
 * server and the built yard. The no-WebGL runs are in scene/no-webgl.spec.ts.
 */

test.beforeEach(() => {
  test.skip(FAKE_API, "no gated server, so no sign-in and no signed-in root");
});

// The place, then "Practice" while the town is made up (S302-AC5: the demo stack runs in sample mode), then how to move,
// then how to turn the view (S310-AC10, desktop or phone words); on desktop, how to run and jump (S311-AC6).
const NAME =
  /^Practice yard\. (Practice\. )?Walk with the arrow keys or the stick\. (Click to look around \(Q, E, R, F\); Esc lets go\. Scroll to come closer \(\+, -\)\. Hold Shift to run\. Press Space to jump|Drag the yard to look around\. Pinch to come closer)\.$/;

test("S301-AC14: the canvas names the place and how to move; a polite live region says the name once", async ({ page, taps }) => {
  await taps.coldLoad("/");
  const canvas = page.locator("canvas");
  await expect(canvas).toHaveAttribute("role", "img");
  await expect(canvas).toHaveAttribute("aria-label", NAME);
  await expect(page.getByRole("img", { name: NAME })).toHaveCount(1);
  const live = page.getByTestId("live-region");
  await expect(live).toHaveAttribute("aria-live", "polite");
  await expect(live).toHaveText("Practice yard");
  // Switching views must not say it again: the same element, never re-made, still holds the one line.
  await live.evaluate((el) => el.setAttribute("data-mark", "first"));
  await page.keyboard.press("v");
  await page.keyboard.press("v");
  await worldReady(page);
  await expect(page.locator("[role='status'][data-mark='first']")).toHaveText("Practice yard");
});

test("S311-AC6: on a phone the canvas name says how to walk and look, and names neither Shift nor Space @phone", async ({ page, taps, isMobile }) => {
  test.skip(!isMobile, "the desktop name is in run.spec.ts");
  await taps.coldLoad("/");
  const canvas = page.locator("canvas");
  await expect(canvas).toHaveAttribute("aria-label", /Pinch to come closer\.$/);
  await expect(canvas).not.toHaveAttribute("aria-label", /Shift|Space/);
});

test("S301-AC14: with labels off the name plate hides and the canvas still names the place", async ({ page, taps }) => {
  await taps.coldLoad("/?labels=off");
  await expect(page.getByTestId("world-label")).toHaveCount(0);
  await expect(page.getByRole("heading")).toHaveCount(0);
  await expect(page.getByRole("img", { name: NAME })).toHaveCount(1);
});

test("S301-AC14: labels on by default shows the plate", async ({ page, taps }) => {
  await taps.coldLoad("/");
  await expect(page.getByTestId("world-label")).toHaveText("Practice yard");
});

test.describe("reduced motion", () => {
  test.use({ reducedMotion: "reduce" });
  test("S301-AC14: under reduced motion active loops are 0, no fade runs and no audio context is made", async ({ page, taps }) => {
    await page.addInitScript(() => {
      const w = window as unknown as Record<string, unknown>;
      w.audioMade = 0;
      for (const name of ["AudioContext", "webkitAudioContext", "OfflineAudioContext"]) {
        const real = w[name] as (new (...a: unknown[]) => unknown) | undefined;
        if (!real) continue;
        w[name] = new Proxy(real, {
          construct(target, args, newTarget) {
            (w.audioMade as number) += 1;
            return Reflect.construct(target, args, newTarget);
          },
        });
      }
    });
    await taps.coldLoad("/");
    expect(await page.evaluate(() => matchMedia("(prefers-reduced-motion: reduce)").matches), "the preference is on").toBe(true);
    expect(await page.evaluate(() => (window as unknown as { __mm: { activeLoops(): number | null } }).__mm.activeLoops())).toBe(0);
    expect(await page.evaluate(() => document.getAnimations().length), "no CSS animation or transition runs").toBe(0);
    await page.keyboard.press("v");
    await expect(page.getByTestId("town-plain"), "the Plain view lists the sample town (S302-AC14)").toBeVisible();
    expect(await page.evaluate(() => document.getAnimations().length), "no fade into the Plain view").toBe(0);
    expect(await page.evaluate(() => (window as unknown as { audioMade: number }).audioMade), "no audio context was created").toBe(0);
  });
});

test("S301-AC14: two failed starts show the Plain page, with no console error", async ({ page }) => {
  await page.goto("/?mmFail=start");
  await expect(page.getByRole("heading", { name: "Practice yard" })).toBeVisible();
  await expect(page.getByTestId("town-plain"), "the Plain view lists the sample town (S302-AC14)").toBeVisible();
  await expect(page.locator("canvas")).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Plain view" })).toHaveCount(0);
  await expect(page.getByTestId("live-region")).toHaveText("Practice yard");
});

test("S301-AC14: no CSP violation or console error under production headers", async ({ page, taps }) => {
  await page.addInitScript(() => {
    const w = window as unknown as { cspHits: string[] };
    w.cspHits = [];
    document.addEventListener("securitypolicyviolation", (e) => w.cspHits.push(`${e.violatedDirective} ${e.blockedURI}`));
  });
  const response = await page.goto("/");
  const csp = response?.headers()["content-security-policy"] ?? "";
  test.skip(!csp.includes("script-src 'self'") || !csp.includes("style-src 'self'"), "not run: the stack does not serve S901's CSP headers");
  await worldReady(page);
  await page.keyboard.press("v");
  await expect(page.getByTestId("town-plain"), "the Plain view lists the sample town (S302-AC14)").toBeVisible();
  await page.keyboard.press("v");
  await worldReady(page);
  expect(await page.evaluate(() => (window as unknown as { cspHits: string[] }).cspHits), "no securitypolicyviolation event").toEqual([]);
  // Console errors fail the test through the `problems` fixture.
  void taps;
});

test("S301-AC15: V opens the Plain view and a second V returns to the yard", async ({ page, taps }) => {
  await taps.coldLoad("/");
  const button = page.getByRole("button", { name: "Plain view" });
  await expect(button, "one control, in the yard").toHaveCount(1);
  await expect(button).toHaveAttribute("aria-pressed", "false");

  await page.keyboard.press("v");
  await expect(page.getByRole("heading", { name: "Practice yard" })).toBeVisible();
  await expect(page.getByTestId("town-plain"), "the Plain view lists the sample town (S302-AC14)").toBeVisible();
  await expect(page.locator("canvas"), "the yard is not drawn in the Plain view").toHaveCount(0);
  await expect(button, "the same one control, in the Plain view").toHaveCount(1);
  await expect(button).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByRole("main")).toHaveCount(1);

  await page.keyboard.press("v");
  await worldReady(page);
  await expect(page.locator("canvas")).toHaveCount(1);
  await expect(page.getByTestId("town-plain")).toHaveCount(0);
  await expect(button).toHaveAttribute("aria-pressed", "false");
});

test("S301-AC15: a click on Plain view opens it and a second click returns", async ({ page, taps, isMobile }) => {
  test.skip(isMobile, "the phone project taps it");
  await taps.coldLoad("/");
  const button = page.getByRole("button", { name: "Plain view" });
  await taps.click(button, "open the Plain view");
  await expect(page.getByTestId("town-plain"), "the Plain view lists the sample town (S302-AC14)").toBeVisible();
  await taps.click(button, "back to the yard");
  await worldReady(page);
  await expect(page.locator("canvas")).toHaveCount(1);
  await taps.expectAtMost(2, "Plain view and back");
});

test("S301-AC15: the Plain view stays focused on its control, so the keyboard keeps working", async ({ page, taps }) => {
  await taps.coldLoad("/");
  const button = page.getByRole("button", { name: "Plain view" });
  await button.focus();
  await page.keyboard.press("Enter");
  await expect(page.getByTestId("town-plain"), "the Plain view lists the sample town (S302-AC14)").toBeVisible();
  await expect(button, "focus stays on the control after the switch").toBeFocused();
  await page.keyboard.press("Enter");
  await worldReady(page);
  await expect(button).toBeFocused();
});

test("S301-AC15: tap twice @phone", async ({ page, taps, isMobile }) => {
  test.skip(!isMobile, "phone project only");
  await taps.coldLoad("/");
  const button = page.getByRole("button", { name: "Plain view" });
  const box = (await button.boundingBox())!;
  expect(box.width, "a 44 px target").toBeGreaterThanOrEqual(44);
  expect(box.height).toBeGreaterThanOrEqual(44);
  await taps.tap(button, "open the Plain view");
  await expect(page.getByRole("heading", { name: "Practice yard" })).toBeVisible();
  await expect(page.getByTestId("town-plain"), "the Plain view lists the sample town (S302-AC14)").toBeVisible();
  await expect(page.getByTestId("touch-stick"), "touch controls leave with the yard").toHaveCount(0);
  await taps.tap(button, "back to the yard");
  await worldReady(page);
  await expect(page.locator("canvas[data-tier='phone']")).toHaveCount(1);
  await taps.expectAtMost(2, "Plain view and back");
});
