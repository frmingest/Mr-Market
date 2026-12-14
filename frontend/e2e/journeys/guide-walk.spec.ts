import { readFileSync } from "node:fs";
import type { Page } from "@playwright/test";
import { AUTH_FILE, FAKE_API } from "../../playwright.auth";
import { yardWords } from "../../src/places/practice-yard/words";
import { nearKind } from "../../src/world/nearestTower";
import { expect, seedSave, test, towerCount, worldReady } from "../support/fixtures";
import { firstAt, firstOff, layoutOf, sampleAnswer, sampleLayout, straightSpots, walkTo, type Sample } from "../support/walk";

/**
 * S201-AC18, AC21, AC22 (e2e) and AC26 (e2e): walking the newcomer's guide in a browser, and coming back (S201-T3).
 * The demo stack runs in sample mode, so the yard holds the 30-tower sample town; the walk's spots come from the same
 * layout the page draws (plan decision 12). Every project starts signed in, with no guide key saved.
 * The two walks are @slow (nightly): CI's software renderer walks the figure at about 0.4 m/s, see walk.ts.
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

/**
 * S201-AC18: the line for a step shows within 0.5 s of the walk reaching the place that finishes it.
 * The step happened after the walk's last look before `reached` and by `reached`; the page draws the line in the frame
 * the figure gets there, so the line is often recorded before `reached` and never before that earlier look.
 */
async function lineFollows(page: Page, want: string, log: readonly Sample[], reached: Sample | null, why: string, passed = false): Promise<void> {
  expect(reached, `the walk reached the place: ${why}`).not.toBeNull();
  // A line the walk went on past (`passed`) is checked in the record only; otherwise it is on screen now.
  if (!passed) await expect(line(page)).toHaveText(want);
  const i = log.indexOf(reached!);
  const since = i > 0 ? log[i - 1]!.t : reached!.t - 250;
  const shown = (await linesSeen(page)).find((l) => l.text === want && l.t > since);
  expect(shown, `"${want}" was recorded`).toBeTruthy();
  expect(shown!.t - reached!.t, `"${want}" within 0.5 s of ${why}`).toBeLessThanOrEqual(500);
  await oneTeacher(page);
}

/** Opens the Plain view and comes back; the guide is gone while the Plain view is open, and stays gone. */
async function plainEnds(page: Page, taps: import("../support/fixtures").Taps): Promise<void> {
  const button = page.getByRole("button", { name: "Plain view" });
  await taps.click(button, "open the Plain view");
  await expect(button).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByTestId("guide-line"), "no guide in the Plain view").toHaveCount(0);
  await taps.click(button, "back to the yard");
  await expect(button).toHaveAttribute("aria-pressed", "false");
  await expect(skip(page)).toHaveCount(0);
  await expect(line(page)).toHaveText("");
}

async function linesAre(page: Page, want: readonly string[]): Promise<void> {
  const all = await linesSeen(page);
  expect(all.map((l) => l.text).filter((t) => t !== "")).toEqual(want);
  for (const { text } of all) expect(text, "no count, tick or cheer").not.toMatch(/\d|[!✓✔★%/]/);
}

/**
 * In the sample town every tower near a route from the start is fog or behind fog, so a newcomer meets fog first.
 * To walk the steps in the order they are listed (reach, read, find fog, fog, Plain view), this test serves the
 * sample town's own towers reordered: its first 8 clear towers fill the far row, then 1 fog tower starts the next.
 */
test("S201-AC17: clear first, the steps come in order, each line within 0.5 s of the walk", { tag: "@slow" }, async ({ page, taps }) => {
  const sample = sampleAnswer();
  const looks = sampleLayout();
  const clearIds = looks.filter((t) => !t.fog).slice(0, 8).map((t) => t.id);
  const fogId = looks.find((t) => t.fog)!.id;
  const towers = [...clearIds, fogId].map((id) => sample.towers.find((t) => t.id === id)!);
  await page.route("**/api/world", (route) => route.fulfill({ json: { ...sample, towers } }));
  const placed = layoutOf(towers);
  const fogTower = placed.find((t) => t.fog)!;
  const clearSpot = { x: START.x, z: Math.max(...placed.filter((t) => !t.fog).map((t) => t.z)) + 2 };
  const away = { x: START.x, z: fogTower.z + 5 };
  const fogSpot = { x: fogTower.x, z: fogTower.z + 1.8 };
  expect(nearKind(clearSpot, placed), "the clear spot").toBe("clear");
  expect(nearKind(away, placed), "the away spot").toBe("none");
  expect(nearKind({ x: fogTower.x, z: away.z }, placed), "the turn").toBe("none");
  expect(nearKind(fogSpot, placed), "the fog spot").toBe("fog");

  await recordLines(page);
  await taps.coldLoad("/");
  await expect.poll(() => towerCount(page)).toBe(placed.length);
  await expect(line(page)).toHaveText(G.reach);

  let log = await walkTo(page, clearSpot.x, clearSpot.z);
  await lineFollows(page, G.read, log, firstAt(log, placed, "clear"), "standing next to a clear tower");
  log = await walkTo(page, away.x, away.z);
  await lineFollows(page, G.findFog, log, firstOff(log, placed, "clear"), "leaving the clear tower");
  log = await walkTo(page, fogSpot.x, fogSpot.z);
  await lineFollows(page, G.fog, log, firstAt(log, placed, "fog"), "standing next to fog");
  log = await walkTo(page, fogSpot.x, away.z);
  await lineFollows(page, G.plain, log, firstOff(log, placed, "fog"), "leaving the fog");

  await plainEnds(page, taps);
  await taps.expectAtMost(2, "finish the guide (walks not counted)");
  await linesAre(page, [G.reach, G.read, G.findFog, G.fog, G.plain]);
});

test("S201-AC18: the shortest route in the sample town, straight north and back; each line within 0.5 s; no count or cheer", { tag: "@slow" }, async ({ page, taps }) => {
  const placed = sampleLayout();
  const w = straightSpots(placed, START);
  expect(nearKind(w.gap, placed), "the gap spot is next to the clear row").toBe("clear");
  expect(nearKind(w.away, placed), "the away spot is next to nothing").toBe("none");
  await recordLines(page);
  await taps.coldLoad("/");
  await expect.poll(() => towerCount(page)).toBe(placed.length);
  await expect(line(page)).toHaveText(G.reach);

  // Through the fog row: next to fog, the fog line comes first (S201-AC17); past it, next to the clear row, read.
  const up = await walkTo(page, w.gap.x, w.gap.z);
  await lineFollows(page, G.fog, up, firstAt(up, placed, "fog"), "reaching the fog row", true);
  await lineFollows(page, G.read, up, firstAt(up.slice(up.indexOf(firstAt(up, placed, "fog")!)), placed, "clear"), "leaving the fog");

  // Back south through the gap: leaving the clear row ends read.
  const down = await walkTo(page, w.away.x, w.away.z);
  await lineFollows(page, G.plain, down, firstOff(down, placed, "clear"), "leaving the clear row");

  await plainEnds(page, taps);
  await linesAre(page, [G.reach, G.fog, G.read, G.plain]);
});

test("S201-AC26: at most one guide line in every state of the yard, and no second guide", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByTestId("guide-line").or(page.getByRole("heading", { name: "Practice yard" })).first()).toBeAttached();
  expect(await page.getByTestId("guide-line").count(), "while loading").toBeLessThanOrEqual(1);
  await worldReady(page);
  await expect(line(page)).toHaveText(G.reach);
  await oneTeacher(page);
  const plain = page.getByRole("button", { name: "Plain view" });
  await plain.click();
  await expect(page.getByTestId("guide-line"), "Plain view open").toHaveCount(0);
  await plain.click();
  await oneTeacher(page);
  await expect(line(page), "the Plain view ended the guide").toHaveText("");
  await page.reload();
  await worldReady(page);
  await oneTeacher(page);
  await expect(page.getByRole("status").filter({ hasText: /tower|fog|Plain view/ }), "no second guide speaks").toHaveCount(0);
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
  await plain.focus();
  await page.keyboard.press("Enter"); // by keys, not a click
  await expect(page.getByTestId("guide-line"), "no guide in the Plain view").toHaveCount(0);
  await page.keyboard.press("Enter");
  await expect(plain).toHaveAttribute("aria-pressed", "false");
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
