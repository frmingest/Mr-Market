import { readFileSync } from "node:fs";
import type { Page, TestInfo } from "@playwright/test";
import { FAKE_API } from "../../playwright.auth";
import { landWords } from "../../src/places/holding-land/words";
import { landPlan } from "../../src/places/holding-land/plan";
import { yardWords } from "../../src/places/practice-yard/words";
import { budgetVerdict, readBudgets, type Tier } from "../../src/engine/perf/budgets";
import { drawStats, expect, figureAt, test, viewOf, worldReady } from "../support/fixtures";
import { sampleAnswer } from "../support/walk";

/**
 * S103-AC1, AC2, AC15 and AC14 in a browser (S103-T5): go in from a tower's card and come back. The sample town puts no
 * tower near the start, and CI's software renderer walks slowly, so these tests serve the sample town with the wanted
 * company moved to the nearest place in the row closest to the start, hold the model files back (the shapes draw, as
 * S303-AC12 allows), and run there with Shift. One walk with the models, and the walk to a land's keep, are @slow.
 */

test.beforeEach(async ({ page, isMobile }) => {
  test.skip(FAKE_API, "no gated server, so no signed-in root");
  // The same shape with fewer pixels: a walk is paced by the software renderer (as market.spec.ts does).
  if (!isMobile) await page.setViewportSize({ width: 800, height: 450 });
});

type Tower = { id: string; name: string; wall: { value: string | null }; mood: { value: string } };
/** The answer's place 27: the row nearest the start, just left of the way north. */
const NEAR = 27;

function townWith(id: string): { towers: Tower[]; tower: Tower } {
  const towers = [...(sampleAnswer().towers as unknown as Tower[])];
  const from = towers.findIndex((t) => t.id === id);
  [towers[from], towers[NEAR]] = [towers[NEAR]!, towers[from]!];
  // Its neighbour across the way is a known one, so at equal reach the answer's order names ours.
  const beside = towers.findIndex((t) => t.id === "thdy");
  [towers[beside], towers[NEAR + 1]] = [towers[NEAR + 1]!, towers[beside]!];
  return { towers, tower: towers[NEAR]! };
}

const plate = (page: Page) => page.getByTestId("knock-plate");
const gatePlate = (page: Page) => page.getByTestId("spot-plate");
const card = (page: Page) => page.getByTestId("tower-card");
const cover = (page: Page) => page.getByTestId("place-cover");
const place = (page: Page) => page.evaluate(() => (window as unknown as { __mm: { place: string } }).__mm.place);
const knocked = (page: Page) => page.evaluate(() => (window as unknown as { __mm: { knocked: () => string | null } }).__mm.knocked());

/** Every phase the cover takes from here on. */
async function recordPhases(page: Page): Promise<() => Promise<string[]>> {
  await page.evaluate(() => {
    const seen: string[] = [];
    (window as unknown as { __phases: string[] }).__phases = seen;
    const el = document.querySelector('[data-testid="place-cover"]')!;
    new MutationObserver((records) => {
      // Each change's old value and then the last one, so a phase shorter than a tick is not lost.
      for (const p of [...records.map((r) => r.oldValue!), el.getAttribute("data-phase")!].slice(1)) {
        if (seen[seen.length - 1] !== p) seen.push(p);
      }
    }).observe(el, { attributes: true, attributeFilter: ["data-phase"], attributeOldValue: true });
  });
  return () => page.evaluate(() => [...(window as unknown as { __phases: string[] }).__phases]);
}

/** Runs one way until `there` shows. On a land the keep or the wall stops him, so nothing is run past. */
async function runUntil(page: Page, key: "ArrowUp" | "ArrowDown", there: ReturnType<typeof plate>): Promise<void> {
  await page.keyboard.down("Shift");
  await page.keyboard.down(key);
  try {
    await expect(there).toBeVisible({ timeout: 60_000 });
  } finally {
    await page.keyboard.up(key);
    await page.keyboard.up("Shift");
  }
}

/**
 * North up the yard to the near row: a run most of the way, then a walk that lets go on the hero's own spot, just inside
 * that row's reach. Waiting on the plate alone lets a fast screen carry him on to the row behind.
 */
async function toTower(page: Page, there: ReturnType<typeof plate>): Promise<void> {
  const past = (z: number) => expect.poll(async () => (await figureAt(page))!.z, { timeout: 60_000, intervals: [30] }).toBeLessThan(z);
  await page.keyboard.down("Shift");
  await page.keyboard.down("ArrowUp");
  try {
    await past(0);
    await page.keyboard.up("Shift");
    await past(-6.2);
  } finally {
    await page.keyboard.up("Shift");
    await page.keyboard.up("ArrowUp");
  }
  await expect(there).toBeVisible();
}

/** The yard with the company near the start, walked to, its card open. */
async function atCard(page: Page, id: string, { models = false } = {}): Promise<Tower> {
  const { towers, tower } = townWith(id);
  await page.route("**/api/world", (r) => r.fulfill({ json: { ...sampleAnswer(), towers } }));
  if (!models) await page.route(/\/assets\/[^/]+\.glb$/, () => {}); // never answered: the shapes stay
  await page.goto("/");
  await worldReady(page);
  await toTower(page, plate(page).filter({ hasText: tower.name }));
  // Let the hero stop: what is read now is what he must come back to.
  await page.waitForTimeout(500);
  await plate(page).getByRole("button").click();
  await expect(card(page)).toBeVisible();
  return tower;
}

const arrived = async (page: Page) => {
  await expect.poll(() => place(page)).toBe("holding-land");
  await expect(cover(page)).toHaveAttribute("data-phase", "idle", { timeout: 30_000 });
};
/** Straight onto a company's land by the Plain view's list, with no walk up the yard: for tests that begin on the land. */
async function onLand(page: Page, name: string): Promise<{ asked: string[]; kept: string }> {
  await page.route(/\/assets\/[^/]+\.glb$/, () => {});
  await page.goto("/");
  await worldReady(page);
  await page.getByTestId("plain-view-button").click();
  await expect(page.getByTestId("town-plain")).toBeVisible();
  const kept = await storage(page);
  const asked: string[] = [];
  page.on("request", (r) => asked.push(new URL(r.url()).pathname));
  await page.getByRole("button", { name: `${landWords.itsLand}: ${name}` }).click();
  await page.getByTestId("plain-view-button").click();
  await arrived(page);
  await worldReady(page);
  return { asked, kept };
}
const home = async (page: Page) => {
  await expect.poll(() => place(page)).toBe("practice-yard");
  await expect(cover(page)).toHaveAttribute("data-phase", "idle", { timeout: 30_000 });
};

/** The words drawn on the screen: what a sighted player could read, and nothing said only to a screen reader. */
const screenWords = (page: Page) =>
  page.evaluate(() => {
    const words: string[] = [];
    const walk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    for (let n = walk.nextNode(); n; n = walk.nextNode()) {
      const el = n.parentElement!;
      if (el.closest(".sr-only, [hidden], script, style, noscript") || !el.checkVisibility({ visibilityProperty: true })) continue;
      words.push(...(n.textContent ?? "").split(/\s+/).filter((w) => /[\p{L}\p{N}]/u.test(w)));
    }
    return words;
  });

test("S103-AC1, S103-AC2, S103-AC15, S103-AC14: Go in from Pip's card, stand on his land facing the keep, and go out by the gate as you came", async ({ page }) => {
  const pip = await atCard(page, "pip");
  await expect(card(page).getByRole("button", { name: landWords.goIn })).toBeVisible();
  await expect(card(page).getByRole("button", { name: yardWords.fourDays.open })).toBeVisible();
  const spot = await figureAt(page);
  const view = await viewOf(page);
  const phases = await recordPhases(page);

  // A second press changes nothing: the card is gone with the first.
  await card(page).getByRole("button", { name: landWords.goIn }).dblclick();
  await arrived(page);
  expect(await phases()).toEqual(["fadingOut", "loading", "fadingIn", "idle"]);
  await expect(page.locator(".world canvas")).toHaveCount(1);

  // AC1: on the spawn, the start view looking north at the keep, the company's name shown, said and on the canvas.
  expect(await figureAt(page)).toEqual(landPlan.spawn);
  expect(await viewOf(page)).toEqual({ yaw: 0, pitch: landPlan.startPitch, distance: 7 });
  await expect(page.getByTestId("world-label")).toHaveText(pip.name);
  await expect(page.getByTestId("live-region")).toHaveText(pip.name);
  await expect(page.locator(".world canvas")).toHaveAccessibleName(new RegExp(`^${pip.name}\\. Practice\\.`));
  await expect(card(page)).toHaveCount(0);
  await expect(plate(page)).toHaveCount(0);
  await expect(gatePlate(page)).toHaveCount(0);
  // The yard's watchers stay behind.
  for (const gone of ["guide", "town-line", "cart-slate", "tower-reason", "what-changed"]) await expect(page.getByTestId(gone)).toHaveCount(0);
  await expect(page.getByTestId("practice-badge")).toBeVisible();
  await expect(page.getByTestId("plain-view-button")).toBeVisible();
  const words = await screenWords(page);
  expect(words.length, words.join(" ")).toBeLessThanOrEqual(35);

  // AC2: south to the gate; K goes out.
  await runUntil(page, "ArrowDown", gatePlate(page));
  await expect(gatePlate(page)).toContainText(landWords.gate);
  await expect(gatePlate(page).getByRole("button")).toHaveText("Go out (K)");
  await page.keyboard.press("k");
  await home(page);
  expect(await figureAt(page)).toEqual(spot);
  expect(await viewOf(page)).toEqual(view);
  await expect(page.getByTestId("world-label")).toHaveText(yardWords.name);
  await expect(page.getByTestId("live-region")).toHaveText(yardWords.name);
  await expect(card(page)).toHaveCount(0);
  await expect(page.getByRole("button", { name: `Knock on ${pip.name}` })).toBeFocused();
  expect(await knocked(page)).toBeNull();
});

test("S103-AC1: under reduced motion the move is a cut, with the name shown, and the hero holds still in no fade", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  const tower = await atCard(page, "ambc"); // an unsurveyed wall: its keep keeps the scaffold and mist
  const phases = await recordPhases(page);
  await card(page).getByRole("button", { name: landWords.goIn }).click();
  await arrived(page);
  // Covered only until the new scene has drawn; no fade either way.
  expect((await phases()).filter((p) => p.startsWith("fading"))).toEqual([]);
  expect((await phases()).at(-1)).toBe("idle");
  expect(await figureAt(page)).toEqual(landPlan.spawn);
  await expect(page.getByTestId("world-label")).toHaveText(tower.name);
  await expect(cover(page)).toHaveCSS("transition-duration", "0s");

  // S312-AC10: the speed check walks the yard's own path, so a land shows the developer view without its button.
  await page.keyboard.press("p");
  await expect(page.getByTestId("dev-overlay")).toBeVisible();
  await expect(page.getByTestId("speed-check")).toHaveCount(0);
  await runUntil(page, "ArrowDown", gatePlate(page));
  await page.keyboard.press("k");
  await home(page);
  await expect(page.getByTestId("speed-check").getByRole("button", { name: "Speed check" })).toBeVisible();
});

test("S103-AC1: Esc skips the fade and does nothing else; a tap on the cover skips it too", async ({ page }) => {
  await atCard(page, "kbks");
  let phases = await recordPhases(page);
  // Both presses in one task, so the second lands while the fade is running however slow the frames are.
  await page.evaluate((label) => {
    [...document.querySelectorAll("button")].find((b) => b.textContent === label)!.click();
    setTimeout(() => window.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true })), 50);
  }, landWords.goIn);
  await arrived(page);
  expect(await phases()).not.toContain("fadingIn");
  await expect(card(page)).toHaveCount(0);
  await expect(page.getByTestId("plain-view")).toHaveCount(0);

  // The Plain view on a land shows that land; closing it comes back to the same one.
  await page.getByTestId("plain-view-button").click();
  await expect(page.getByTestId("land-plain")).toBeVisible();
  await page.getByTestId("plain-view-button").click();
  await arrived(page);
  // The canvas is new: keys pressed before it draws are not heard.
  await worldReady(page);
  expect(await figureAt(page)).toEqual(landPlan.spawn);

  await runUntil(page, "ArrowDown", gatePlate(page));
  phases = await recordPhases(page);
  await page.evaluate(() => {
    document.querySelector<HTMLButtonElement>('[data-testid="spot-plate"] button')!.click();
    setTimeout(() => document.querySelector<HTMLDivElement>('[data-testid="place-cover"]')!.click(), 50);
  });
  await home(page);
  expect(await phases()).not.toContain("fadingIn");
});

test("S103-AC1, S103-AC2, S103-AC6, S103-AC15: by touch at 390 x 844, tap in and tap out; the stick comes back @phone", async ({ page, isMobile }) => {
  test.skip(!isMobile, "the phone project's test");
  const tower = await atCard(page, "bchm");
  const spot = await figureAt(page);
  // AC6: his pose is this company's on its land, and the day's company's in the yard; the two differ here.
  const inYard = await hook(page, "cart");
  expect(tower.mood.value).not.toBe(inYard);
  await card(page).getByRole("button", { name: landWords.goIn }).tap();
  await arrived(page);
  expect(await hook(page, "cart")).toBe(tower.mood.value);
  expect(await figureAt(page)).toEqual(landPlan.spawn);
  expect((await viewOf(page))?.distance).toBe(11);
  await expect(page.getByTestId("world-label")).toHaveText(tower.name);
  await expect(page.getByTestId("touch-stick")).toBeVisible();
  // A long name stands beside the Practice badge, never under it (3d-world rule 19).
  const [name, badge] = [await page.getByTestId("world-label").boundingBox(), await page.getByTestId("practice-badge").boundingBox()];
  expect(name!.x + name!.width).toBeLessThanOrEqual(badge!.x);
  await expect(page.locator(".world-hint")).toContainText(landWords.viewHintPhone);
  const words = await screenWords(page);
  expect(words.length, words.join(" ")).toBeLessThanOrEqual(35);
  await runUntil(page, "ArrowDown", gatePlate(page));
  await expect(gatePlate(page).getByRole("button")).toHaveText(landWords.goOut);
  await gatePlate(page).getByRole("button").tap();
  await home(page);
  expect(await figureAt(page)).toEqual(spot);
  expect(await hook(page, "cart")).toBe(inYard);
  await expect(page.getByTestId("touch-stick")).toBeVisible();
  // The Knock button stands inside its plate, however long the name.
  const [box, knock] = [await plate(page).boundingBox(), await plate(page).getByRole("button").boundingBox()];
  expect(knock!.x + knock!.width).toBeLessThanOrEqual(box!.x + box!.width);
});

test("S103-AC1, S103-AC2, S103-AC7, S103-AC14: with the models in, the keep's door opens the same card, and its Go out leads home", { tag: "@slow" }, async ({ page }) => {
  const pip = await atCard(page, "pip", { models: true });
  const spot = await figureAt(page);
  const kept = await storage(page);
  const asked: string[] = [];
  page.on("request", (r) => asked.push(new URL(r.url()).pathname));
  await card(page).getByRole("button", { name: landWords.goIn }).click();
  await arrived(page);
  await runUntil(page, "ArrowUp", plate(page));
  await expect(plate(page)).toContainText(pip.name);
  await page.keyboard.press("k");
  await expect(card(page)).toHaveAccessibleName(pip.name);
  await expect(page.getByTestId("tower-card-cart")).toHaveCount(0);
  await expect(card(page).getByRole("button", { name: landWords.goIn })).toHaveCount(0);
  await expect(card(page).getByRole("button", { name: yardWords.fourDays.open })).toBeVisible();
  await card(page).getByRole("button", { name: landWords.goOut }).click();
  await home(page);
  expect(await figureAt(page)).toEqual(spot);
  await expect(page.getByRole("button", { name: `Knock on ${pip.name}` })).toBeFocused();
  expect(asked.filter((p) => !p.startsWith("/assets/")), "only the game's own files").toEqual([]);
  expect(await storage(page), "nothing stored").toBe(kept);
});

type Hook = { cart: () => string; models: () => string; memory: () => { geometries: number; textures: number } | null };
const hook = <K extends keyof Hook>(page: Page, key: K) =>
  page.evaluate((k) => (window as unknown as { __mm: Record<string, () => unknown> }).__mm[k]!(), key) as Promise<ReturnType<Hook[K]>>;
const budget = readBudgets(JSON.parse(readFileSync(new URL("../../perf/budgets.json", import.meta.url), "utf8"))).places["holding-land"]!;

/** In to a company's land with every model drawn. The files are held back for the walk up the yard only, for CI's speed. */
async function landWithModels(page: Page, id: string): Promise<{ fetched: string[] }> {
  let letGo = () => {};
  const held = new Promise<void>((done) => (letGo = done));
  await page.route(/\/assets\/[^/]+\.glb$/, async (r) => {
    await held;
    await r.continue();
  });
  await atCard(page, id, { models: true });
  letGo();
  await expect.poll(() => hook(page, "models"), { timeout: 60_000 }).toBe("drawn");
  const fetched: string[] = [];
  page.on("request", (r) => fetched.push(new URL(r.url()).pathname));
  await card(page).getByRole("button", { name: landWords.goIn }).click();
  await arrived(page);
  return { fetched };
}

async function light(page: Page, info: TestInfo, tier: Tier): Promise<void> {
  const { fetched } = await landWithModels(page, "pip");
  await expect(page.locator("canvas")).toHaveAttribute("data-tier", tier);
  await page.waitForTimeout(500); // the counts are the last whole frame's
  expect(await hook(page, "models")).toBe("drawn");
  expect(fetched.filter((p) => p.endsWith(".glb"))).toEqual([]);
  const stats = (await drawStats(page))!;
  for (const [metric, n] of [["draws", stats.draws], ["triangles", stats.triangles]] as const) {
    const limit = budget[metric][tier];
    info.annotations.push({ type: metric, description: `holding-land ${tier}: ${n} of ${limit} (headless count)` });
    expect(budgetVerdict(n, limit, budget.blockAbove), `${metric} ${n} of ${limit}`).toBe("ok");
  }
}

test("S103-AC8: a land fetches no new model file and stays inside the desktop budget", async ({ page }, info) => {
  await light(page, info, "desktop");
});

test("S103-AC8: at 390 x 844 a land fetches no new model file and stays inside the phone budget @phone", async ({ page, isMobile }, info) => {
  test.skip(!isMobile, "the phone project's test");
  await light(page, info, "phone");
});

test("S103-AC8: ten visits leave as much in memory as one", { tag: "@slow" }, async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await landWithModels(page, "pip");
  const settled = async () => {
    await page.waitForTimeout(500);
    return hook(page, "memory");
  };
  const visits = [await settled()];
  for (let i = 1; i < 10; i += 1) {
    await runUntil(page, "ArrowDown", gatePlate(page));
    await page.keyboard.press("k");
    await home(page);
    await page.waitForTimeout(500);
    await plate(page).getByRole("button").click();
    await card(page).getByRole("button", { name: landWords.goIn }).click();
    await arrived(page);
    visits.push(await settled());
  }
  expect(visits[0]!.geometries).toBeGreaterThan(0);
  // The first land visit follows the yard's own first drawing; from the second on every visit is the same.
  expect(visits[9], JSON.stringify(visits)).toEqual(visits[1]);
  expect(visits[9]!.geometries, JSON.stringify(visits)).toBeLessThanOrEqual(visits[0]!.geometries);
  expect(visits[9]!.textures, JSON.stringify(visits)).toBeLessThanOrEqual(visits[0]!.textures);
});

/** From a land's spawn to the stone (west) or Mr Market (east): slantwise to his side of the path, then north until it shows. */
async function walkTo(page: Page, side: "west" | "east", there: ReturnType<typeof plate>): Promise<void> {
  const key = side === "west" ? "ArrowLeft" : "ArrowRight";
  await page.keyboard.down("Shift");
  await page.keyboard.down("ArrowUp");
  await page.keyboard.down(key);
  try {
    await expect.poll(async () => Math.abs((await figureAt(page))!.x), { timeout: 60_000, intervals: [30] }).toBeGreaterThan(2.6);
    await page.keyboard.up(key);
    await expect(there).toBeVisible({ timeout: 60_000 });
  } finally {
    for (const k of [key, "ArrowUp", "Shift"]) await page.keyboard.up(k);
  }
}
const slate = (page: Page) => page.getByTestId("cart-slate");
const panel = (page: Page) => page.getByTestId("weigh-panel");
const storage = (page: Page) => page.evaluate(() => JSON.stringify([Object.entries(localStorage).sort(), Object.entries(sessionStorage).sort(), document.cookie]));

test("S103-AC5, S103-AC7, S103-AC15: read the wall stone by K; Esc gives the plate its focus back; walking away closes it", async ({ page }) => {
  const { asked, kept } = await onLand(page, "Pip's Lemonade");
  await walkTo(page, "west", gatePlate(page));
  await expect(gatePlate(page)).toContainText(landWords.stone);
  const read = gatePlate(page).getByRole("button");
  await expect(read).toHaveText("Read it (K)");
  await expect(plate(page)).toHaveCount(0);
  await expect(slate(page)).toHaveCount(0);
  await page.keyboard.press("k");
  const stone = page.getByTestId("stone-card");
  await expect(stone).toHaveAccessibleName(landWords.stone);
  await expect(stone.getByRole("heading")).toBeFocused();
  await expect(stone).toContainText("Granite walls, strong. Second strongest of five wall kinds.");
  await expect(stone).toContainText(/Figures dated \d{4}-\d\d-\d\d/);
  await expect(gatePlate(page)).toBeHidden();
  await page.keyboard.press("Escape");
  await expect(stone).toHaveCount(0);
  await expect(read).toBeFocused();
  await read.click();
  await expect(stone).toBeVisible();
  await runUntil(page, "ArrowDown", gatePlate(page).filter({ hasText: landWords.gate }));
  await expect(stone).toHaveCount(0);
  expect(asked.filter((p) => !p.startsWith("/assets/")), "only the game's own files").toEqual([]);
  expect(await storage(page), "nothing stored").toBe(kept);
});

test("S103-AC6, S103-AC7, S103-AC15: no price until next to Mr Market; K weighs it; walking away closes his slate and panel", async ({ page }) => {
  const { asked, kept } = await onLand(page, "Pip's Lemonade");
  const pip = sampleAnswer().towers.find((t) => t.id === "pip") as unknown as { price: { amount: string; currency: string } };
  const price = `${pip.price.amount} ${pip.price.currency}`;
  expect((await screenWords(page)).join(" ")).not.toContain(pip.price.currency);
  await walkTo(page, "east", slate(page));
  await expect(slate(page)).toContainText(price);
  await expect(gatePlate(page)).toHaveCount(0);
  await expect(slate(page).getByRole("button")).toHaveText("Weigh it (K)");
  await page.keyboard.press("k");
  await expect(panel(page).getByRole("heading")).toBeFocused();
  await expect(panel(page)).toContainText(price);
  await page.keyboard.press("Escape");
  await expect(panel(page)).toHaveCount(0);
  await expect(slate(page).getByRole("button")).toBeFocused();
  await page.keyboard.press("k");
  await expect(panel(page)).toBeVisible();
  await runUntil(page, "ArrowDown", gatePlate(page));
  await expect(panel(page)).toHaveCount(0);
  await expect(slate(page)).toHaveCount(0);
  expect(asked.filter((p) => !p.startsWith("/assets/")), "only the game's own files").toEqual([]);
  expect(await storage(page), "nothing stored").toBe(kept);
});

test("S103-AC10: the Plain view opened in the middle of a fade is not stuck, and a second visit starts at the gate", async ({ page }) => {
  await atCard(page, "pip");
  // Pressed from inside the page the moment the fade starts: it is over sooner than a test can look.
  await page.evaluate(() => {
    const cover = document.querySelector("[data-testid=place-cover]")!;
    new MutationObserver((_, seen) => {
      if (cover.getAttribute("data-phase") !== "fadingOut") return;
      seen.disconnect();
      document.querySelector<HTMLElement>("[data-testid=plain-view-button]")!.click();
    }).observe(cover, { attributes: true });
  });
  await card(page).getByRole("button", { name: landWords.goIn }).click();
  const toggle = page.getByTestId("plain-view-button");
  const land = page.getByTestId("land-plain");
  await expect(land).toBeVisible();
  await page.waitForTimeout(600); // longer than the fade
  await land.getByRole("button", { name: landWords.allTowers }).click();
  await expect(page.getByTestId("town-plain")).toBeVisible();
  await page.getByRole("button", { name: `${landWords.itsLand}: Pip's Lemonade` }).click();
  await toggle.click();
  await arrived(page);
  await worldReady(page);
  await page.keyboard.press("ArrowUp", { delay: 500 });
  await expect.poll(async () => (await figureAt(page))!.z).toBeLessThan(landPlan.spawn.z - 0.3);
  await toggle.click();
  await land.getByRole("button", { name: landWords.allTowers }).click();
  await page.getByRole("button", { name: `${landWords.itsLand}: Pip's Lemonade` }).click();
  await toggle.click();
  await arrived(page);
  await worldReady(page);
  expect(await figureAt(page)).toEqual(landPlan.spawn);
});

test("S103-AC5, S103-AC6, S103-AC15: by touch the stone and the slate open by tap, without a key named, and the stick steps aside @phone", async ({ page, isMobile }) => {
  test.skip(!isMobile, "the phone project's test");
  await onLand(page, "Pip's Lemonade");
  const stick = page.getByTestId("touch-stick");
  await walkTo(page, "west", gatePlate(page));
  await expect(gatePlate(page).getByRole("button")).toHaveText(landWords.readIt);
  await gatePlate(page).getByRole("button").tap();
  await expect(page.getByTestId("stone-card")).toBeInViewport({ ratio: 1 });
  await expect(stick).toHaveCount(0);
  await page.getByTestId("stone-card").getByRole("button").tap();
  await expect(stick).toBeVisible();
  // Well south of both, east past the path, then north to Mr Market: each leg has metres to spare on a slow screen.
  await hold(page, "ArrowDown", async () => (await figureAt(page))!.z > 5);
  await hold(page, "ArrowRight", async () => (await figureAt(page))!.x > 2.6);
  await hold(page, "ArrowUp", () => slate(page).isVisible());
  await expect(slate(page).getByRole("button")).toHaveText("Weigh it");
  await slate(page).getByRole("button").tap();
  await expect(panel(page)).toBeInViewport({ ratio: 1 });
  await expect(stick).toHaveCount(0);
});

/** Holds one arrow until `there` is true. */
async function hold(page: Page, key: string, there: () => Promise<boolean>): Promise<void> {
  await page.keyboard.down(key);
  try {
    await expect.poll(there, { timeout: 60_000, intervals: [30] }).toBe(true);
  } finally {
    await page.keyboard.up(key);
  }
}

test("S103-AC9: a land's scene that cannot be fetched leads back to where he stood, with the line; the next try works", async ({ page, problems }) => {
  const blocked = /\/assets\/LandScene-[^/]+\.js(\?.*)?$/;
  await page.route(blocked, (r) => r.abort("blockedbyclient"));
  await atCard(page, "pip");
  const was = { at: await figureAt(page), view: await viewOf(page) };
  await card(page).getByRole("button", { name: landWords.goIn }).click();
  const line = page.getByTestId("picture-lost");
  await expect(line).toHaveText(landWords.failed);
  await expect(line).toHaveAttribute("role", "status");
  await home(page);
  expect({ at: await figureAt(page), view: await viewOf(page) }).toEqual(was);
  await expect(page.getByRole("button", { name: "Knock on Pip's Lemonade" })).toBeFocused();
  await expect(page.getByTestId("land-plain")).toHaveCount(0);
  // The browser and React each say why on the console; nothing else may be there.
  expect(problems.filter((p) => !/dynamically imported module|LandScene/.test(p))).toEqual([]);
  problems.splice(0);
  await page.unroute(blocked);
  await plate(page).getByRole("button").click();
  await card(page).getByRole("button", { name: landWords.goIn }).click();
  await arrived(page);
  await expect(line).toBeEmpty();
});

test("S103-AC9: a lost picture comes back as the same land", async ({ page }) => {
  await onLand(page, "Pip's Lemonade");
  await page.keyboard.press("ArrowRight", { delay: 400 });
  await page.waitForTimeout(400);
  const was = await figureAt(page);
  await page.evaluate(() => {
    const canvas = document.querySelector("canvas")!;
    canvas.setAttribute("data-old", "yes");
    canvas.getContext("webgl2")!.getExtension("WEBGL_lose_context")!.loseContext();
  });
  await expect(page.getByTestId("picture-lost")).not.toBeEmpty();
  await expect(page.locator("canvas:not([data-old])")).toHaveCount(1);
  await expect(page.getByTestId("picture-lost")).toBeEmpty();
  await worldReady(page);
  expect(await place(page)).toBe("holding-land");
  expect(await figureAt(page)).toEqual(was);
  await expect(page.getByTestId("world-label")).toHaveText("Pip's Lemonade");
});

test("S103-AC10, S103-AC7: Its land in the Plain view, and both views always show the same place @phone", async ({ page, isMobile }) => {
  await page.route(/\/assets\/[^/]+\.glb$/, () => {});
  await page.goto("/");
  await worldReady(page);
  const spot = await figureAt(page);
  const toggle = page.getByTestId("plain-view-button");
  const asked: string[] = [];
  page.on("request", (r) => asked.push(new URL(r.url()).pathname));
  await toggle.click();
  const land = page.getByTestId("land-plain");
  await expect(page.getByTestId("town-plain")).toBeVisible();
  const kept = await storage(page); // the guide has noted the Plain view by now; a land adds nothing
  for (const [id, name] of [["pip", "Pip's Lemonade"], ["ambc", "Almondsbury Candles"], ["hgrl", "Harrowgate Rail"]] as const) {
    await page.getByRole("button", { name: `${landWords.itsLand}: ${name}` }).click();
    await expect(land.getByRole("heading", { name })).toBeFocused();
    const [title, out] = [await land.getByRole("heading", { name }).boundingBox(), await page.getByRole("button", { name: "Sign out" }).boundingBox()];
    if (isMobile) expect(title!.y, "the name clears Sign out").toBeGreaterThanOrEqual(out!.y + out!.height);
    await expect(page.getByTestId("town-plain")).toHaveCount(0);
    await expect(page.getByTestId("land-plain-weighed")).toHaveCount(0);
    await land.getByRole("button", { name: "Weigh it" }).click();
    await expect(page.getByTestId("land-plain-weighed").getByRole("listitem").first()).toHaveText(name);
    await land.getByRole("button", { name: landWords.allTowers }).click();
    await expect(page.getByRole("button", { name: `${landWords.itsLand}: ${name}` })).toBeFocused();
    expect(await page.evaluate(() => document.querySelectorAll("[data-land]").length), id).toBe(30);
  }
  // In by the list, seen in 3D, back by the list, and the yard is as it was.
  await page.getByRole("button", { name: `${landWords.itsLand}: Pip's Lemonade` }).click();
  await toggle.click();
  await arrived(page);
  await worldReady(page);
  expect(await figureAt(page)).toEqual(landPlan.spawn);
  await expect(page.getByTestId("world-label")).toHaveText("Pip's Lemonade");
  await toggle.click();
  await expect(land.getByRole("heading", { name: "Pip's Lemonade" })).toBeVisible();
  await land.getByRole("button", { name: landWords.allTowers }).click();
  // Another company straight after: the yard's spot is still the one to come home to.
  await page.getByRole("button", { name: `${landWords.itsLand}: Harrowgate Rail` }).click();
  await land.getByRole("button", { name: landWords.allTowers }).click();
  await toggle.click();
  await home(page);
  await worldReady(page);
  expect(await figureAt(page)).toEqual(spot);
  expect(asked.filter((p) => !p.startsWith("/assets/")), "only the game's own files").toEqual([]);
  expect(await storage(page), "nothing stored").toBe(kept);
});
