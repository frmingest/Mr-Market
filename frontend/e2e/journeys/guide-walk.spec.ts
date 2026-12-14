import { readFileSync } from "node:fs";
import type { Page } from "@playwright/test";
import { AUTH_FILE, FAKE_API } from "../../playwright.auth";
import { yardWords } from "../../src/places/practice-yard/words";
import { nearKind } from "../../src/world/nearestTower";
import { expect, seedSave, test, towerCount, worldReady } from "../support/fixtures";
import { clearSpot, firstAt, fogSpot, sampleLayout, walkTo, type Sample } from "../support/walk";

/**
 * S201-AC18, AC21, AC22 (e2e) and AC26 (e2e): walking the newcomer's guide in a browser, and coming back (S201-T3).
 * The demo stack runs in sample mode, so the yard holds the 30-tower sample town; the walk's spots come from the same
 * layout the page draws (plan decision 12). Every project starts signed in, with no guide key saved.
 */

const KEY = "mm.guide";
const G = yardWords.guide;
const START = { x: 0, z: 10 };

test.beforeEach(() => {
  test.skip(FAKE_API, "no gated server, so no signed-in root");
});

const line = (page: Page) => page.getByTestId("guide-line");
const skip = (page: Page) => page.getByRole("button", { name: G.skip });

/** Records each new guide line with the page's clock, from before the app's scripts run. */
async function recordLines(page: Page): Promise<void> {
  await page.addInitScript(() => {
    const seen: { t: number; text: string }[] = [];
    (window as unknown as { __guideLines: typeof seen }).__guideLines = seen;
    let last: string | null = null;
    new MutationObserver(() => {
      const text = document.querySelector("[data-testid='guide-line']")?.textContent ?? null;
      if (text !== null && text !== last) seen.push({ t: performance.now(), text });
      last = text;
    }).observe(document, { subtree: true, childList: true, characterData: true });
  });
}
const linesSeen = (page: Page) =>
  page.evaluate(() => (window as unknown as { __guideLines: { t: number; text: string }[] }).__guideLines);

/** S201-AC26: one guide line on screen at most, and no list, tick or count beside it. */
async function oneTeacher(page: Page): Promise<void> {
  await expect(page.getByTestId("guide-line"), "one guide line").toHaveCount(1);
  await expect(page.getByTestId("guide").locator("li, ol, ul, progress, meter"), "no checklist or progress").toHaveCount(0);
}

/** S201-AC18: the line for a step shows within 0.5 s of the walk reaching the place that finishes it. */
async function lineFollows(page: Page, want: string, reached: Sample | null, why: string): Promise<void> {
  expect(reached, `the walk reached the place: ${why}`).not.toBeNull();
  await expect(line(page)).toHaveText(want);
  const shown = (await linesSeen(page)).find((l) => l.text === want && l.t >= reached!.t - 250);
  expect(shown, `"${want}" was recorded`).toBeTruthy();
  // The walk reads the spot every 100 ms, so the step finished up to 100 ms before `reached`; the line may lead it a little.
  expect(shown!.t - reached!.t, `"${want}" within 0.5 s of ${why}`).toBeLessThanOrEqual(500);
  await oneTeacher(page);
}

test("S201-AC18: each line follows the walk within 0.5 s; no line counts, ticks or cheers", async ({ page, taps }) => {
  const placed = sampleLayout();
  const fog = fogSpot(placed, START);
  const clear = clearSpot(placed);
  await recordLines(page);
  await taps.coldLoad("/");
  await expect.poll(() => towerCount(page), { message: "the yard drew the sample town" }).toBe(placed.length);
  await expect(line(page)).toHaveText(G.reach);
  await oneTeacher(page);

  // Reach, by the nearest fog tower: next to fog, the fog line comes first (S201-AC17).
  let log = await walkTo(page, fog.x, fog.z);
  await lineFollows(page, G.fog, firstAt(log, placed, "fog"), `standing next to ${fog.tower.name}`);

  // Walking away from the fog ends that step; read is the one left before the Plain view.
  log = await walkTo(page, fog.x, fog.z + 4);
  await lineFollows(page, G.read, firstAt(log, placed, "none"), "leaving the fog");

  // Round the west end of the grid to a clear tower, then away from it.
  await walkTo(page, clear.x, fog.z + 4);
  log = await walkTo(page, clear.x, clear.z);
  expect(firstAt(log, placed, "clear"), `standing next to ${clear.tower.name}`).not.toBeNull();
  await expect(line(page), "next to a clear tower, read is still the step").toHaveText(G.read);
  log = await walkTo(page, clear.x, fog.z + 4);
  const left = log.find((s) => nearKind(s, placed) !== "clear") ?? null;
  await lineFollows(page, G.plain, left, "leaving the clear tower");

  // The Plain view ends the guide; back in the yard there is no line and no Skip.
  await taps.click(page.getByRole("button", { name: "Plain view" }), "open the Plain view");
  await taps.click(page.getByRole("button", { name: "Plain view" }), "back to the yard");
  await expect(skip(page)).toHaveCount(0);
  await expect(line(page)).toHaveText("");
  await taps.expectAtMost(2, "finish the guide (walks not counted)");

  const all = await linesSeen(page);
  expect(all.map((l) => l.text).filter((t) => t !== "")).toEqual([G.reach, G.fog, G.read, G.plain]);
  for (const { text } of all) expect(text, "no count, tick or cheer").not.toMatch(/\d|[!✓✔★%/]/);
  expect(JSON.parse((await page.evaluate((k) => localStorage.getItem(k), KEY))!)).toMatchObject({ skipped: false });
});

test("S201-AC21: a reload after reach and read picks up at the fog step", async ({ page }) => {
  await seedSave(page, KEY, { v: 1, done: ["reach", "read"], skipped: false });
  await page.goto("/");
  await worldReady(page);
  await expect(line(page)).toHaveText(G.findFog);
  await page.reload();
  await worldReady(page);
  await expect(line(page), "the same step after a second reload").toHaveText(G.findFog);
  await oneTeacher(page);
});

for (const [who, save] of [
  ["skipped", { v: 1, done: ["reach"], skipped: true }],
  ["finished", { v: 1, done: ["reach", "read", "findFog", "fog", "plain"], skipped: false }],
] as const) {
  test(`S201-AC21: a ${who} newcomer who reloads sees no line and no Skip`, async ({ page }) => {
    await seedSave(page, KEY, save);
    await page.goto("/");
    await worldReady(page);
    await expect.poll(() => towerCount(page)).toBe(30);
    await expect(skip(page)).toHaveCount(0);
    await expect(line(page)).toHaveText("");
  });
}

test("S201-AC17: opening the Plain view at the first step ends the guide", async ({ page }) => {
  await page.goto("/");
  await worldReady(page);
  await expect(line(page)).toHaveText(G.reach);
  const plain = page.getByRole("button", { name: "Plain view" });
  await plain.click();
  await plain.click();
  await expect(skip(page)).toHaveCount(0);
  await expect(line(page)).toHaveText("");
  await page.reload();
  await worldReady(page);
  await expect.poll(() => towerCount(page)).toBe(30);
  await expect(skip(page), "still over after a reload").toHaveCount(0);
});

test("S201-AC22: one key written, no request carries it", async ({ page }) => {
  await page.addInitScript(() => {
    const writes: string[] = [];
    (window as unknown as { __writes: string[] }).__writes = writes;
    const set = Storage.prototype.setItem;
    Storage.prototype.setItem = function (k: string, v: string) {
      writes.push(`${this === window.sessionStorage ? "session" : "local"}:${k}`);
      return set.call(this, k, v);
    };
    for (const name of ["removeItem", "clear"] as const) {
      const f = Storage.prototype[name] as (...a: unknown[]) => unknown;
      Storage.prototype[name] = function (this: Storage, ...a: unknown[]) {
        writes.push(`${name}:${String(a[0] ?? "")}`);
        return f.apply(this, a);
      } as never;
    }
  });
  const sent: string[] = [];
  page.on("request", (r) => sent.push([r.url(), JSON.stringify(r.headers()), r.postData() ?? ""].join(" ")));

  await page.goto("/");
  await worldReady(page);
  await expect(line(page)).toHaveText(G.reach);
  await skip(page).click();
  await expect(skip(page)).toHaveCount(0);
  const writes = await page.evaluate(() => (window as unknown as { __writes: string[] }).__writes);
  expect(writes.length, "the guide wrote its key").toBeGreaterThan(0);
  expect(new Set(writes), "one key written, nothing removed").toEqual(new Set([`local:${KEY}`]));
  expect(await page.evaluate(() => Object.keys(localStorage)), "the only stored key").toEqual([KEY]);
  expect(await page.evaluate(() => sessionStorage.length), "nothing in session storage").toBe(0);

  await page.reload();
  await worldReady(page);
  await expect.poll(() => towerCount(page)).toBe(30);
  await expect(skip(page), "the key holds the skip").toHaveCount(0);
  for (const s of sent) {
    expect(s, "no request carries the key").not.toContain(KEY);
    expect(s, "no request carries the guide's value").not.toContain('"skipped"');
  }
});

test("S201-AC22: blocked storage starts at reach, with no console error", async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(window, "localStorage", {
      get() {
        throw new DOMException("The operation is insecure.", "SecurityError");
      },
    });
  });
  await page.goto("/");
  await worldReady(page);
  await expect(line(page)).toHaveText(G.reach);
  await skip(page).click();
  await expect(skip(page), "skip still works, in memory").toHaveCount(0);
  // The `problems` fixture fails the test on any console error or page error.
});

test("S201-AC22: an unreadable stored value starts at reach, with no console error", async ({ page }) => {
  await page.addInitScript((k) => localStorage.setItem(k, "{not json"), KEY);
  await page.goto("/");
  await worldReady(page);
  await expect(line(page)).toHaveText(G.reach);
});

test("S201-AC22: the saved sign-in state holds no guide key", async () => {
  const state = readFileSync(AUTH_FILE, "utf8");
  expect(state, "the stack's saved state").not.toContain(KEY);
});
