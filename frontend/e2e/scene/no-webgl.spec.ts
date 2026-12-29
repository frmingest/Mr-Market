import type { Page } from "@playwright/test";
import { FAKE_API } from "../../playwright.auth";
import { expect, test } from "../support/fixtures";

/**
 * S301-AC14 with WebGL off (3D standard rules 45 and 49). The project launches Chromium with WebGL disabled; if
 * SwiftShader stays on anyway, the second test makes `getContext` refuse WebGL, so the Plain page is proved either way.
 * Fixtures fail any console error, so "no console error" is asserted by every test here.
 */

test.beforeEach(() => {
  test.skip(FAKE_API, "no gated server, so no signed-in root");
});

/** `/plain` asks for no world answer, so S301's empty line stays; `/` asks once and lists the sample town (S302-AC14). */
async function expectPlainPage(page: Page, listed = true): Promise<void> {
  const here = listed ? page.getByTestId("town-plain") : page.getByText("Nothing here yet");
  await expect(page.getByRole("heading", { name: "Practice yard" })).toBeVisible();
  await expect(here).toBeVisible();
  await expect(page.locator("canvas"), "no 3D on the Plain page").toHaveCount(0);
  await expect(page.getByRole("button", { name: "Plain view" }), "no yard to return to, so no control").toHaveCount(0);
  await expect(page.getByRole("main")).toHaveCount(1);
  await page.keyboard.press("v");
  await expect(here, "V changes nothing without a yard").toBeVisible();
}

test("S301-AC14: WebGL off shows the Plain page", async ({ page }, info) => {
  await page.goto("/");
  await expectPlainPage(page);
  const stillOn = await page.evaluate(() => {
    const c = document.createElement("canvas");
    return !!(c.getContext("webgl2") ?? c.getContext("webgl"));
  });
  info.annotations.push({ type: "webgl", description: stillOn ? "SwiftShader stayed on; see the stubbed run" : "WebGL really off" });
});

test("S301-AC14: WebGL refused by getContext shows the Plain page", async ({ page }) => {
  await page.addInitScript(() => {
    const real = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, kind: string, ...rest: unknown[]) {
      if (/webgl/i.test(kind)) return null;
      return (real as (k: string, ...r: unknown[]) => RenderingContext | null).call(this, kind, ...rest);
    } as typeof real;
  });
  await page.goto("/");
  await expectPlainPage(page);
});

test("S301-AC14: /plain opens the Plain page directly", async ({ page }) => {
  await page.goto("/plain");
  await expectPlainPage(page, false);
});

test("S103-AC10: Its land and back, with WebGL off", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Its land: Pip's Lemonade" }).click();
  const land = page.getByTestId("land-plain");
  await expect(land.getByRole("heading", { name: "Pip's Lemonade" })).toBeFocused();
  await expect(land).toContainText("Granite walls, strong.");
  await land.getByRole("button", { name: "Back to all towers" }).click();
  await expect(page.getByRole("button", { name: "Its land: Pip's Lemonade" })).toBeFocused();
  await expect(page.locator("canvas")).toHaveCount(0);
});
