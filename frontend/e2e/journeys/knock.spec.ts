import type { Page } from "@playwright/test";
import { FAKE_API } from "../../playwright.auth";
import { shellWords } from "../../src/data/words/shell";
import { yardPlan } from "../../src/places/practice-yard/plan";
import { knockTarget } from "../../src/world/knockLogic";
import { expect, test, towerCount, worldReady } from "../support/fixtures";
import { sampleAnswer, sampleLayout, straightSpots, walkTo } from "../support/walk";

/**
 * S107-AC1, AC2, AC4, AC6 and AC7: knocking on a tower in a browser (S107-T2). The demo stack serves the 30-tower
 * sample town; the spots come from the same layout and the same pure choice the page uses, so a changed layout fails
 * loudly. The walks are @slow (nightly): CI's software renderer walks the figure at about 0.4 m/s (walk.ts).
 */

const START = yardPlan.spawn;
const plate = (page: Page) => page.getByTestId("knock-plate");
const card = (page: Page) => page.getByRole("dialog");
const knocked = (page: Page) => page.evaluate(() => (window as unknown as { __mm: { knocked: () => string | null } }).__mm.knocked());

test.beforeEach(() => {
  test.skip(FAKE_API, "no gated server, so no signed-in root");
});

/** The two boxes do not overlap (player-experience rule 15: the card and plate never cover the guide, slate or stick). */
async function apart(page: Page, a: string, b: string): Promise<void> {
  const [ba, bb] = [await page.locator(a).boundingBox(), await page.locator(b).boundingBox()];
  if (!ba || !bb) return; // one of them is not on screen
  const overlap = ba.x < bb.x + bb.width && bb.x < ba.x + ba.width && ba.y < bb.y + bb.height && bb.y < ba.y + ba.height;
  expect(overlap, `${a} and ${b} overlap`).toBe(false);
}

const HUD = [".cart-slate", ".plain-view-button", ".sound-button", ".world-hint", ".practice-badge", ".login-out"];

/**
 * Draws a long name and a long reason where the yard draws them, without the walk (the nightly walks read the real
 * ones), and checks at each size that nothing lies over them (bug 474).
 */
async function reasonReadable(page: Page, sizes: readonly (readonly [number, number])[], always: readonly string[]): Promise<void> {
  await page.goto("/");
  await worldReady(page);
  await expect(page.locator(".cart-slate")).toBeVisible();
  await page.evaluate(() => {
    const reason = document.querySelector(".tower-reason")!;
    reason.textContent = "Pip and Partners Lemonade Holding: no price stored; net debt could not be worked out because total borrowings were not found";
    const plate = document.createElement("section");
    plate.className = "knock-plate";
    plate.innerHTML = '<p class="knock-plate-name">Pip and Partners Lemonade Holding</p><button type="button" class="knock-button">Knock (K)</button>';
    reason.parentElement!.append(plate);
  });
  // One read of every box per size: a call for each is too slow on a software renderer. Missing or covered parts are named.
  const wrong = (others: readonly string[]) =>
    page.evaluate((names) => {
      const box = (q: string) => document.querySelector(q)?.getBoundingClientRect();
      const bad: string[] = [];
      for (const q of [".tower-reason", ".knock-plate"]) {
        const a = box(q)!;
        if (a.height === 0 || a.left < 0 || a.top < 0 || a.right > innerWidth || a.bottom > innerHeight) bad.push(`${q} is not all on screen`);
        for (const other of [...names, ".knock-plate"].filter((n) => n !== q)) {
          const b = box(other);
          if (!b || b.height === 0) bad.push(`${other} is not there`);
          else if (a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom) bad.push(`${q} and ${other}`);
        }
      }
      return bad;
    }, others);
  const check = async (guide: boolean) => {
    for (const [width, height] of sizes) {
      await page.setViewportSize({ width, height });
      await expect.poll(() => wrong(guide ? [...always, ".guide-on"] : always), { message: `${width} x ${height}, guide ${guide}` }).toEqual([]);
    }
  };
  await check(true);
  await page.locator(".guide-skip").click();
  await check(false);

  // A panel at the bottom centre: the stack stays clear of it, and in a low window, with no room, the reason steps aside.
  const reason = page.getByTestId("tower-reason");
  for (const panel of ["weigh-panel", "what-changed"]) {
    await page.evaluate((name) => {
      const box = document.createElement("div");
      box.className = name;
      box.id = "drawn-panel";
      box.innerHTML = "<p>Wisteria Glassworks</p><p>Price between middle and high.</p><p>50 COIN, 1 Dec 2026</p><p>Made up.</p>";
      document.querySelector("main")!.append(box);
    }, panel);
    for (const [width, height] of sizes) {
      await page.setViewportSize({ width, height });
      if (height <= 500) await expect(reason).toBeHidden();
      else await expect.poll(() => wrong([`.${panel}`]), { message: `${width} x ${height}, ${panel}` }).toEqual([]);
    }
    await page.evaluate(() => document.getElementById("drawn-panel")!.remove());
    await expect(reason).toBeVisible();
  }

  // The tower's card says both reasons itself: the plate hides under it, and so does the line.
  await page.evaluate(() => void ((document.querySelector(".knock-plate") as HTMLElement).hidden = true));
  await expect(reason).toBeHidden();
}

/** Every storage write and every request from here on, so a knock that sends or stores anything fails (S107-AC6). */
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

/** Two spots: one next to a tower of the row nearest the start, one next to a different tower behind it. */
function spots() {
  const placed = sampleLayout();
  const w = straightSpots(placed, START);
  const fogRowZ = Math.max(...placed.filter((t) => t.fog).map((t) => t.z));
  const first = { x: START.x, z: fogRowZ + 1.9 };
  const a = knockTarget(first, placed);
  const b = knockTarget(w.gap, placed);
  const names = new Map(sampleAnswer().towers.map((t) => [t.id, (t as unknown as { name: string }).name]));
  return { placed, first, gap: w.gap, away: w.away, a, b, nameOf: (id: string) => names.get(id)! };
}

test("S107-AC1: no plate at the start; the view hint shows, and K knocks nothing", async ({ page }) => {
  await page.goto("/");
  await worldReady(page);
  await expect.poll(() => towerCount(page)).toBe(30);
  await expect(plate(page)).toHaveCount(0);
  await expect(page.locator(".world-hint")).toContainText(shellWords.viewHintDesktop);
  await page.keyboard.press("k");
  await expect(card(page)).toHaveCount(0);
  expect(await knocked(page)).toBeNull();
});

test("S107-AC1: the Plain view shows no plate", async ({ page }) => {
  await page.goto("/");
  await worldReady(page);
  await page.getByTestId("plain-view-button").click();
  await expect(plate(page)).toHaveCount(0);
});

test("S313-AC6: a tower's reason stays readable: nothing lies over it on a wide screen or in a small window", async ({ page }) => {
  await reasonReadable(page, [[1440, 900], [1280, 720], [1100, 700], [720, 450]], HUD);
});

test("S107-AC1, S107-AC2, S107-AC4, S107-AC6, S107-AC7, S315-AC8: walk up, knock with K and a click, close three ways, walk on; nothing sent or stored", { tag: "@slow" }, async ({ page, taps }) => {
  const s = spots();
  expect(s.a, "the first spot is next to a tower").not.toBeNull();
  expect(s.b, "the gap spot is next to a tower").not.toBeNull();
  expect(s.b!.id, "the two spots name different towers").not.toBe(s.a!.id);
  expect(knockTarget(s.away, s.placed), "the away spot is next to nothing").toBeNull();
  const w = await watch(page);
  await taps.coldLoad("/");
  await expect.poll(() => towerCount(page)).toBe(30);

  // AC1: walking up shows the plate with the tower's name; the view hint steps aside.
  await walkTo(page, s.first.x, s.first.z);
  const nameA = s.nameOf(s.a!.id);
  await expect(plate(page)).toContainText(nameA);
  await expect(plate(page)).toContainText("Knock (K)");
  await expect(page.getByTestId("tower-reason")).toContainText(nameA); // an unfinished tower says why, beside its plate
  for (const other of [".guide-on", ".cart-slate", ".plain-view-button", ".sound-button", ".tower-reason"]) await apart(page, ".knock-plate", other);
  for (const other of [".guide-on", ".cart-slate", ".plain-view-button", ".sound-button", ".world-hint"]) await apart(page, ".tower-reason", other);
  await expect(page.locator(".world-hint")).not.toContainText(shellWords.viewHintDesktop);
  await expect(page.locator(".world-hint")).toContainText(shellWords.walkHint);

  const writesBefore = (await w.writes()).length;
  const sentBefore = w.sent.length;

  // AC2 and AC7: K knocks in one tap; focus lands on the company's name; the card is a dialog named by it.
  const tapsBefore = taps.count;
  await taps.press("k", "knock");
  await expect(card(page)).toHaveAccessibleName(nameA);
  await expect(page.getByTestId("tower-reason")).toBeHidden(); // the card says it (bug 474)
  expect(taps.count - tapsBefore, "read a tower: one tap after the walk").toBe(1);
  await expect(card(page).getByRole("heading", { name: nameA })).toBeFocused();
  await expect(page.getByTestId("tower-card-walls")).not.toBeEmpty();
  await expect(page.getByTestId("tower-card-size")).not.toBeEmpty();
  expect(await knocked(page)).toBe(s.a!.id);
  for (const other of [".guide-on", ".cart-slate", ".plain-view-button", ".sound-button"]) await apart(page, ".tower-card", other);

  // AC4: Esc closes and focus goes back to the Knock button, named "Knock on" and the company (AC7).
  await page.keyboard.press("Escape");
  await expect(card(page)).toHaveCount(0);
  const button = page.getByRole("button", { name: `Knock on ${nameA}` });
  await expect(button).toBeFocused();
  expect(await knocked(page)).toBeNull();

  // AC2: a click knocks too; AC4: Walk on closes.
  await button.click();
  await expect(card(page)).toBeVisible();
  await card(page).getByRole("button", { name: "Walk on" }).click();
  await expect(card(page)).toHaveCount(0);
  await expect(button).toBeFocused();

  // AC4: walking next to another tower closes the card; the plate names the new tower.
  await page.keyboard.press("k");
  await expect(card(page)).toBeVisible();
  await walkTo(page, s.gap.x, s.gap.z);
  await expect(card(page)).toHaveCount(0);
  await expect(plate(page)).toContainText(s.nameOf(s.b!.id));

  // AC4: walking out of reach closes the card and the plate goes.
  await page.keyboard.press("k");
  await expect(card(page)).toBeVisible();
  await walkTo(page, s.away.x, s.away.z);
  await expect(card(page)).toHaveCount(0);
  await expect(plate(page)).toHaveCount(0);
  await expect(page.locator(".world-hint")).toContainText(shellWords.viewHintDesktop);

  // AC6: no request and no storage write came from knocking; the guide's own key is written by walking, not knocking.
  const knockSent = w.sent.slice(sentBefore).filter((u) => !/\/(assets|models)\//.test(u));
  expect(knockSent, "no request from knocking").toEqual([]);
  const knockWrites = (await w.writes()).slice(writesBefore).filter((k) => !k.startsWith("mm.guide"));
  expect(knockWrites, "no storage key from knocking").toEqual([]);
});

test.describe("on a 390 x 844 touch screen", () => {
  // The phone project skips @slow, so this nightly walk sets the phone's screen itself.
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });

  test("S313-AC6: a tower's reason stays readable: nothing lies over it on a phone, upright or sideways", async ({ page }) => {
    await reasonReadable(page, [[390, 844], [360, 640], [844, 390], [667, 375]], [...HUD, ".touch-stick"]);
  });

  test("S107-AC1, S107-AC4, S315-AC8: on a phone, Knock is a tap, the stick hides under the card, and Walk on closes it", { tag: "@slow" }, async ({ page }) => {
    const s = spots();
    await page.goto("/");
    await worldReady(page);
    await expect.poll(() => towerCount(page)).toBe(30);
    await walkTo(page, s.first.x, s.first.z);
    const nameA = s.nameOf(s.a!.id);
    await expect(plate(page)).toContainText(nameA);
    await expect(plate(page).getByRole("button")).toHaveText("Knock");
    await expect(page.getByTestId("tower-reason")).toContainText(nameA);
    for (const other of [".guide-on", ".cart-slate", ".touch-stick", ".plain-view-button", ".sound-button", ".tower-reason"]) await apart(page, ".knock-plate", other);
    for (const other of [".guide-on", ".cart-slate", ".touch-stick", ".plain-view-button", ".sound-button", ".world-hint"]) await apart(page, ".tower-reason", other);
    await page.getByRole("button", { name: `Knock on ${nameA}` }).tap();
    await expect(card(page)).toBeVisible();
    await expect(page.getByTestId("touch-stick")).toHaveCount(0);
    for (const other of [".guide-on", ".cart-slate", ".plain-view-button", ".sound-button"]) await apart(page, ".tower-card", other);
    await card(page).getByRole("button", { name: "Walk on" }).tap();
    await expect(card(page)).toHaveCount(0);
    await expect(page.getByTestId("touch-stick")).toBeVisible();
  });
});
