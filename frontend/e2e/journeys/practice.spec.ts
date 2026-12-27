import { readFileSync } from "node:fs";
import { FAKE_API } from "../../playwright.auth";
import { expect, test, towerCount, worldReady } from "../support/fixtures";

/**
 * S302-AC5: "Practice" is on screen the whole time the town is made up, in the yard and in the Plain view, and the
 * canvas name says it. The demo stack runs in sample mode; real mode is routed (S302 plan decision 11).
 */

const sample = JSON.parse(readFileSync(new URL("../../../fixtures/worlds/sample-town.json", import.meta.url), "utf8"))["/world"];

test.beforeEach(() => {
  test.skip(FAKE_API, "no gated server, so no signed-in root");
});

test("S302-AC5: Practice shows in sample mode, in the yard and the Plain view @phone", async ({ page }) => {
  await page.goto("/");
  await worldReady(page);
  const badge = page.getByTestId("practice-badge");
  await expect(badge).toHaveText("Practice");
  await expect(page.locator("canvas")).toHaveAttribute("aria-label", /^Practice yard\. Practice\. /);

  const button = page.getByRole("button", { name: "Plain view" });
  await button.click();
  await expect(button).toHaveAttribute("aria-pressed", "true");
  await expect(badge, "still there in the Plain view").toHaveText("Practice");
  await expect(page.getByText("Practice", { exact: true }), "one Practice, never a second").toHaveCount(1);
  await expect(page.getByTestId("town-plain"), "above the town's lines (S302-AC14)").toBeVisible();

  await button.click();
  await worldReady(page);
  await expect(badge, "and back in the yard").toHaveText("Practice");
});

test("S302-AC5: real mode never shows Practice", async ({ page }) => {
  await page.route("**/api/world", (route) => route.fulfill({ json: { ...sample, mode: "real" } }));
  await page.goto("/?place=yard");
  await worldReady(page);
  await expect.poll(() => towerCount(page), { message: "the answer arrived" }).toBe(30);
  await expect(page.getByTestId("practice-badge")).toHaveCount(0);
  await expect(page.locator("canvas")).not.toHaveAttribute("aria-label", /Practice\. /);
  await page.getByRole("button", { name: "Plain view" }).click();
  await expect(page.getByTestId("practice-badge")).toHaveCount(0);
});
