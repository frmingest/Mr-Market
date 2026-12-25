import { FAKE_API } from "../../playwright.auth";
import { expect, figureAt, modelsState, test, worldReady } from "../support/fixtures";
import { walkTo } from "../support/walk";

/**
 * S314: the people in the yard, against the built yard. The Oracle stands at (-3, 5.3) with a 0.8 m footprint, so a
 * walk north along x = -3 meets him, and passes where his file is refused. The marketplace is not in the practice town.
 */

test.beforeEach(() => {
  test.skip(FAKE_API, "no gated server, so no signed-in root");
});

const PEOPLE = /\/assets\/people-[^/]+\.glb$/;

type Page = import("@playwright/test").Page;
const zOf = async (page: Page) => (await figureAt(page))!.z;

test("S314-AC1, S314-AC2: once drawn, the Oracle is solid: the hero stops before him", async ({ page }) => {
  await page.goto("/");
  await worldReady(page);
  await expect.poll(() => modelsState(page), { timeout: 30_000 }).toBe("drawn");
  await walkTo(page, -3, 8);
  await page.keyboard.down("ArrowUp");
  await expect.poll(() => zOf(page), { message: "walks up to him", timeout: 30_000 }).toBeLessThan(6.3);
  await page.waitForTimeout(1500);
  await page.keyboard.up("ArrowUp");
  const at = (await figureAt(page))!;
  expect(at.z, "stopped at his footprint's south face, or slid along it").toBeGreaterThan(5.7);
});

test("S314-AC5: no file, no person, no obstacle: the yard walks and draws as before", async ({ page, problems }) => {
  await page.route(PEOPLE, (route) => route.fulfill({ status: 404, body: "" }));
  const refused = page.waitForResponse((r) => PEOPLE.test(new URL(r.url()).pathname) && r.status() === 404);
  await page.goto("/");
  await worldReady(page);
  await refused;
  await expect.poll(() => modelsState(page), { message: "the people's group failed", timeout: 30_000 }).toBe("failed");
  await walkTo(page, -3, 3.8); // straight through where the Oracle would stand
  await expect(page.getByTestId("town-line")).toHaveCount(0);
  await expect(page.getByRole("alert")).toHaveCount(0);
  // The browser's 404 line and the loader's line are expected once each; anything else fails.
  const expected = [/^console\.error: Failed to load resource: the server responded with a status of 404/, /^console\.error: .*Could not load \/assets\/people-/];
  for (const e of expected) {
    const i = problems.findIndex((p) => e.test(p));
    if (i >= 0) problems.splice(i, 1);
  }
});
