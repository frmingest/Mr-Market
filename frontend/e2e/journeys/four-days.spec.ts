import { readFileSync } from "node:fs";
import type { Page } from "@playwright/test";
import { FAKE_API } from "../../playwright.auth";
import { yardWords } from "../../src/places/practice-yard/words";
import { PIP_ID } from "../../src/places/practice-yard/fourDays";
import { knockTarget } from "../../src/world/knockLogic";
import { expect, test, towerCount, worldReady } from "../support/fixtures";
import { sampleLayout, walkTo } from "../support/walk";

/**
 * S102-AC1 to AC4, AC6 and AC7: Mr Market's four days at Pip's Lemonade in a browser (S102-T2). The demo stack
 * serves the sample town in practice. The Plain view plays it pre-merge (no walk); the walk to Pip's tower is @slow
 * (nightly), as S107's walks are.
 */

const W = yardWords.fourDays;
const sample = JSON.parse(readFileSync(new URL("../../../fixtures/worlds/sample-town.json", import.meta.url), "utf8"))["/world"];
const panel = (page: Page) => page.getByRole("dialog", { name: W.title });
const day = (page: Page) => page.getByTestId("four-days-day");
const result = (page: Page) => page.getByTestId("four-days-result");

test.beforeEach(() => {
  test.skip(FAKE_API, "no gated server, so no signed-in root");
});

/** Every storage write and every request from here on (S102-AC6). */
async function watch(page: Page): Promise<{ writes: () => Promise<string[]>; sent: string[] }> {
  await page.addInitScript(() => {
    const writes: string[] = [];
    (window as unknown as { __writes: string[] }).__writes = writes;
    const set = Storage.prototype.setItem;
    Storage.prototype.setItem = function (k: string, v: string) {
      writes.push(k);
      return set.call(this, k, v);
    };
  });
  const sent: string[] = [];
  page.on("request", (r) => sent.push(r.url()));
  return { writes: () => page.evaluate(() => [...(window as unknown as { __writes: string[] }).__writes]), sent };
}

/** A click on desktop, a tap on a touch screen. */
async function press(page: Page, name: string, touch: boolean): Promise<void> {
  const b = panel(page).getByRole("button", { name, exact: true });
  if (touch) await b.tap();
  else await b.click();
}

/** Plays the four days: Tuesday's pick is wrong on purpose, the rest are right (S102-AC2 to AC4). */
async function playAll(page: Page, touch: boolean): Promise<void> {
  const picks = [W.answers.price, W.answers.price, W.answers.made, W.answers.price];
  const days = [W.days.monday, W.days.tuesday, W.days.wednesday, W.days.thursday];
  for (let i = 0; i < 4; i++) {
    // AC2: the day's heading has focus; the three answers sit in one order every day.
    await expect(day(page)).toHaveText(days[i]!);
    await expect(day(page)).toBeFocused();
    await expect(panel(page)).toContainText(W.question);
    const answers = panel(page).getByRole("group").getByRole("button");
    await expect(answers).toHaveText([W.answers.price, W.answers.owes, W.answers.made]);
    await press(page, picks[i]!, touch);
    // AC3: a line, the pick locks, then one tap moves on.
    if (i === 1) {
      await expect(result(page)).toHaveText(/^Missed: /);
      await expect(result(page)).toContainText(`The answer was: ${W.answers.owes}.`);
    } else await expect(result(page)).toHaveText(/^Caught it: /);
    for (const b of await answers.all()) await expect(b).toBeDisabled();
    // S311-AC4: focus stays in the card when the answered button locks, so Space does not go to the yard behind it.
    await expect(result(page)).toBeFocused();
    await press(page, i === 3 ? W.toLessons : W.nextDay, touch);
  }
  // AC4: the three lessons, then "Back to the yard".
  await expect(page.getByTestId("four-days-lessons").getByRole("listitem")).toHaveText([...W.lessons]);
  await expect(panel(page).getByRole("button", { name: W.back })).toBeVisible();
}

test("S102-AC1, S102-AC2, S102-AC3, S102-AC4, S102-AC6, S102-AC7: the Plain view plays the four days; Back and Esc close; replay starts Monday; nothing sent or stored", async ({ page }) => {
  const w = await watch(page);
  await page.goto("/");
  await worldReady(page);
  await page.getByRole("button", { name: "Plain view" }).click();
  const open = page.getByRole("button", { name: W.open });
  await expect(open).toBeVisible();
  const writesBefore = (await w.writes()).length;
  const sentBefore = w.sent.length;

  await open.click();
  await expect(panel(page)).toBeVisible();
  await playAll(page, false);
  // AC7: Back closes it and focus goes back to the button that opened it.
  await panel(page).getByRole("button", { name: W.back }).click();
  await expect(panel(page)).toHaveCount(0);
  await expect(open).toBeFocused();

  // AC6: the replay starts at Monday, unanswered. AC7: Esc closes too.
  await open.click();
  await expect(day(page)).toHaveText(W.days.monday);
  await expect(result(page)).toBeEmpty();
  await page.keyboard.press("Escape");
  await expect(panel(page)).toHaveCount(0);
  await expect(open).toBeFocused();

  // AC6: no request and no storage key came from the four days.
  expect(w.sent.slice(sentBefore).filter((u) => !/\/(assets|models)\//.test(u)), "no request").toEqual([]);
  expect((await w.writes()).slice(writesBefore), "no storage key").toEqual([]);
});

test("S102-AC2, S102-AC7: on a 390 x 844 touch screen the Plain view's four days play by tap and fit the screen @phone", async ({ page, isMobile }) => {
  test.skip(!isMobile, "the phone project runs this");
  await page.goto("/");
  await worldReady(page);
  await page.getByRole("button", { name: "Plain view" }).tap();
  const open = page.getByRole("button", { name: W.open });
  await open.tap();
  const box = await panel(page).boundingBox();
  expect(box, "the panel is on screen").not.toBeNull();
  expect(box!.x).toBeGreaterThanOrEqual(0);
  expect(box!.x + box!.width).toBeLessThanOrEqual(390);
  await playAll(page, true);
  await panel(page).getByRole("button", { name: W.back }).tap();
  await expect(panel(page)).toHaveCount(0);
});

test("S102-AC1: a real town's Plain view has no four days", async ({ page }) => {
  await page.route("**/api/world", (route) => route.fulfill({ json: { ...sample, mode: "real" } }));
  await page.goto("/?place=yard");
  await worldReady(page);
  await expect.poll(() => towerCount(page), { message: "the answer arrived" }).toBe(30);
  await page.getByRole("button", { name: "Plain view" }).click();
  await expect(page.getByTestId("town-plain")).toBeVisible();
  await expect(page.getByRole("button", { name: W.open })).toHaveCount(0);
});

/** A spot just west of Pip's Lemonade, reached by a straight walk west then north from the start. */
function pipSpot() {
  const placed = sampleLayout();
  const pip = placed.find((t) => t.id === PIP_ID)!;
  const spot = { x: pip.x - pip.side / 2 - 1, z: pip.z };
  return { placed, spot };
}

test("S102-AC1, S102-AC7: Pip's tower card opens the four days; Esc closes only the panel and the card's button has focus", { tag: "@slow" }, async ({ page }) => {
  const { placed, spot } = pipSpot();
  expect(knockTarget(spot, placed)?.id, "the spot is next to Pip's Lemonade").toBe(PIP_ID);
  await page.goto("/");
  await worldReady(page);
  await expect.poll(() => towerCount(page)).toBe(30);
  await walkTo(page, spot.x, 10);
  await walkTo(page, spot.x, spot.z);
  await page.keyboard.press("k");
  const card = page.getByTestId("tower-card");
  await expect(card).toBeVisible();
  const open = card.getByRole("button", { name: W.open });
  await open.click();
  await expect(panel(page)).toBeVisible();
  await expect(card, "the card hides under the panel").toBeHidden();
  await expect(day(page)).toBeFocused();

  await page.keyboard.press("Escape");
  await expect(panel(page)).toHaveCount(0);
  await expect(card, "one Esc closes only the panel").toBeVisible();
  await expect(open).toBeFocused();

  await open.click();
  await panel(page).getByRole("button", { name: W.back }).click();
  await expect(panel(page)).toHaveCount(0);
  await expect(open).toBeFocused();
});

test.describe("on a 390 x 844 touch screen", () => {
  // The phone project skips @slow, so this nightly walk sets the phone's screen itself.
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });

  test("S102-AC7: on a phone the stick stays hidden under the four days", { tag: "@slow" }, async ({ page }) => {
    const { spot } = pipSpot();
    await page.goto("/");
    await worldReady(page);
    await expect.poll(() => towerCount(page)).toBe(30);
    await walkTo(page, spot.x, 10);
    await walkTo(page, spot.x, spot.z);
    await page.getByRole("button", { name: /^Knock on / }).tap();
    await page.getByTestId("tower-card").getByRole("button", { name: W.open }).tap();
    await expect(panel(page)).toBeVisible();
    await expect(page.getByTestId("touch-stick")).toHaveCount(0);
    await panel(page).getByRole("button", { name: W.back }).tap();
    await page.getByTestId("tower-card").getByRole("button", { name: "Walk on" }).tap();
    await expect(page.getByTestId("touch-stick")).toBeVisible();
  });
});
