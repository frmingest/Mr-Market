import { FAKE_API } from "../../playwright.auth";
import { peopleWords as W } from "../../src/data/words/people";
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
/** A walk at the full desktop window can outlast the time limit on CI's software renderer. */
const small = (page: Page) => page.setViewportSize({ width: 720, height: 450 });
const zOf = async (page: Page) => (await figureAt(page))!.z;

test("S314-AC9, S314-AC10: once drawn, the Oracle is solid: the hero stops before him", async ({ page }) => {
  await small(page);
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
  await small(page);
  await page.route(PEOPLE, (route) => route.fulfill({ status: 404, body: "" }));
  const refused = page.waitForResponse((r) => PEOPLE.test(new URL(r.url()).pathname) && r.status() === 404);
  await page.goto("/");
  await worldReady(page);
  await refused;
  await expect.poll(() => modelsState(page), { message: "the people's group failed", timeout: 30_000 }).toBe("failed");
  await walkTo(page, -3, 3.8); // straight through where the Oracle would stand, and end within his reach
  await expect(plate(page), "nobody to talk to").toHaveCount(0);
  await expect(page.getByTestId("town-line")).toHaveCount(0);
  await expect(page.getByRole("alert")).toHaveCount(0);
  // The browser's 404 line and the loader's line are expected once each; anything else fails.
  const expected = [/^console\.error: Failed to load resource: the server responded with a status of 404/, /^console\.error: .*Could not load \/assets\/people-/];
  for (const e of expected) {
    const i = problems.findIndex((p) => e.test(p));
    if (i >= 0) problems.splice(i, 1);
  }
});

const plate = (page: Page) => page.getByTestId("knock-plate");
const panel = (page: Page) => page.getByTestId("talk-panel");
const line = (page: Page) => page.getByTestId("talk-line");

/** The models drawn, and up to the Oracle from the south-east. */
async function walkUp(page: Page) {
  await worldReady(page);
  await expect.poll(() => modelsState(page), { timeout: 30_000 }).toBe("drawn");
  await walkTo(page, -2.4, 7);
  await expect(plate(page)).toContainText(W.names.oracle);
}

test("S314-AC3: talk, another line, walk on", async ({ page }) => {
  await small(page);
  await page.goto("/");
  await worldReady(page);
  await expect(plate(page), "no plate at the start").toHaveCount(0);
  await walkUp(page);
  await expect(plate(page).getByRole("button", { name: "Talk to The Oracle" })).toHaveText("Talk (K)");
  await page.keyboard.press("k");
  await expect(panel(page)).toBeVisible();
  await expect(panel(page).getByRole("heading")).toBeFocused();
  await expect(line(page)).toHaveText(W.lines.oracle[0]!);
  const stood = await figureAt(page);
  await page.keyboard.down("ArrowLeft");
  await page.waitForTimeout(1000);
  await page.keyboard.up("ArrowLeft");
  expect(await figureAt(page), "the hero stands still").toEqual(stood);
  const another = panel(page).getByRole("button", { name: W.another });
  await another.click(); // every line, and round to the first again, is read in the Plain view below: no walk
  await expect(line(page)).toHaveText(W.lines.oracle[1]!);
  await page.keyboard.press("Escape");
  await expect(panel(page)).toHaveCount(0);
  await expect(plate(page).getByRole("button"), "focus goes back").toBeFocused();
  await plate(page).getByRole("button").click();
  await expect(line(page), "each opening starts at the first line").toHaveText(W.lines.oracle[0]!);
  await panel(page).getByRole("button", { name: W.walkOn }).click();
  await expect(panel(page)).toHaveCount(0);
});

test("S314-AC3: the guard and the scout have no plate", async ({ page }) => {
  await small(page);
  await page.goto("/");
  await worldReady(page);
  await expect.poll(() => modelsState(page), { timeout: 30_000 }).toBe("drawn");
  await walkTo(page, -1.9, -3); // south of the guard, out of every tower's reach
  await expect(plate(page)).toHaveCount(0);
});

test("S314-AC3: another line, one after the other, and round to the first", async ({ page }) => {
  await page.goto("/");
  await worldReady(page);
  await page.getByRole("button", { name: "Plain view" }).click();
  await page.getByRole("button", { name: "Talk to The Oracle" }).click();
  await expect(line(page)).toHaveText(W.lines.oracle[0]!);
  for (const next of [1, 2, 3, 4, 0]) {
    await panel(page).getByRole("button", { name: W.another }).click();
    await expect(line(page)).toHaveText(W.lines.oracle[next]!);
  }
});

test("S314-AC7: Plain view, keys and phone @phone", async ({ page, isMobile }) => {
  await page.goto("/");
  await worldReady(page);
  const view = page.getByRole("button", { name: "Plain view" });
  await view.focus();
  await page.keyboard.press("Enter");
  for (const [id, name] of Object.entries(W.names) as ["oracle" | "partner", string][]) {
    const talk = page.getByRole("button", { name: `Talk to ${name}` });
    await talk.focus();
    await page.keyboard.press("Enter");
    await expect(panel(page).getByRole("heading", { name })).toBeFocused();
    await expect(line(page)).toHaveText(W.lines[id][0]!);
    await expect(panel(page).getByRole("status"), "one live place, so each line is read once").toHaveCount(1);
    expect((await panel(page).innerText()).split(/\s+/).filter(Boolean).length).toBeLessThanOrEqual(35);
    for (const b of [...(await panel(page).getByRole("button").all()), talk]) {
      const box = (await b.boundingBox())!;
      expect(Math.min(box.width, box.height)).toBeGreaterThanOrEqual(44);
    }
    await page.keyboard.press("Escape");
    await expect(panel(page)).toHaveCount(0);
    await expect(talk, "focus goes back").toBeFocused();
  }
  if (!isMobile) return;
  // A phone: the plate says "Talk" with no key, a tap opens the panel, and it fits the screen.
  await view.tap();
  await walkUp(page);
  const button = plate(page).getByRole("button");
  await expect(button).toHaveText(W.talkPhone);
  await button.tap();
  await expect(line(page)).toHaveText(W.lines.oracle[0]!);
  const box = (await panel(page).boundingBox())!;
  expect(box.x).toBeGreaterThanOrEqual(0);
  expect(box.x + box.width).toBeLessThanOrEqual(390);
});
