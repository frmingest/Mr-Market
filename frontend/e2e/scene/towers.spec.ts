import { readFileSync } from "node:fs";
import { FAKE_API } from "../../playwright.auth";
import { budgetVerdict, readBudgets, type Tier } from "../../src/engine/perf/budgets";
import { marksFor, NO_RECORD_FOR_A_BANK, sampleMarks } from "../support/marks";
import { sampleAnswer, walkToBell } from "../support/walk";
import { drawStats, expect, modelsState, refusePointerLock, test, towerCount, viewOf, worldReady } from "../support/fixtures";

/**
 * S303-AC11 (was S303-AC8, and before that S302-AC9): the yard with the 30-tower sample town and its models, counted headless
 * (software WebGL) per tier. Draws stay at or under 70 on desktop and 45 on phone, and triangles at or under 100,000.
 * The demo stack serves the sample town; the test checks that all 30 towers stand and the models are drawn before it
 * counts. These are headless counts, not a real GPU's. S313-AC7: the same counts hold with every tower drawn as a
 * keep (its parts instanced, at most nine tower draws). S309-AC4: the four-side counts include the sky dome, the
 * grass and the cargo piles. S314-AC6: every count here has the four people in it, as the models are drawn first.
 */

const PLACE = "practice-yard";
const DRAW_CAP: Record<Tier, number> = { desktop: 70, phone: 45 };
const TRIANGLE_CAP = 100_000;
const budget = readBudgets(JSON.parse(readFileSync(new URL("../../perf/budgets.json", import.meta.url), "utf8"))).places[PLACE]!;

test.beforeEach(() => {
  test.skip(FAKE_API, "no gated server, so no signed-in root");
});

type Page = import("@playwright/test").Page;

/** Waits until the draw count holds still over 300 ms, then returns the frame's numbers. */
async function settledStats(page: Page) {
  let stats = await drawStats(page);
  await expect
    .poll(async () => {
      const before = stats?.draws ?? 0;
      await page.waitForTimeout(300);
      stats = await drawStats(page);
      return (stats?.draws ?? 0) > 0 && stats!.draws === before;
    }, { message: "the draw count has settled" })
    .toBe(true);
  expect(stats, "the hook knows the numbers; unknown is never a pass").not.toBeNull();
  return stats!;
}

/**
 * The most draws and triangles over `reads` readings about 200 ms apart. A cap is about the worst frame, and a fixed
 * count of readings ends on time even when something in the yard moves and the count never holds still (on CI one
 * reading at desktop size can itself take a second, so a time window could hold only one).
 */
async function peakStats(page: Page, reads = 3) {
  let peak = { draws: 0, triangles: 0 };
  for (let i = 0; i < reads; i += 1) {
    if (i > 0) await page.waitForTimeout(200);
    const s = await drawStats(page);
    expect(s, "the hook knows the numbers; unknown is never a pass").not.toBeNull();
    peak = { draws: Math.max(peak.draws, s!.draws), triangles: Math.max(peak.triangles, s!.triangles) };
  }
  return peak;
}

/** The count once the view has come to rest: the same three times running. A camera still easing after a turn draws other things. */
async function restingStats(page: Page) {
  let last = "";
  let same = 0;
  await expect
    .poll(async () => {
      const s = JSON.stringify(await drawStats(page));
      same = s === last ? same + 1 : 0;
      last = s;
      return same;
    }, { message: "the view has come to rest", intervals: [200] })
    .toBeGreaterThanOrEqual(2);
  return peakStats(page, 1);
}

type View = { yaw: number; pitch: number; distance: number };
/** Done when the view's `field` sits inside any of the closed ranges. Plain data, so the page's CSP needs no eval. */
type Mark = { field: keyof View; ranges: Array<[number, number]> };

/**
 * Holds a key until the view says `done`, the way a player turns it (the hook is read-only). The watch runs in the page
 * on every frame. It starts before the key goes down, and it lets the key go in the page itself: F crosses its range in
 * half a second, so on a slow machine a test that looked or let go from outside would come too late.
 */
async function holdUntil(page: Page, key: string, done: Mark, what: string) {
  const watch = await page.evaluateHandle(({ m, code }) => {
    const there = () => {
      const v = (window as unknown as { __mm: { view(): View | null } }).__mm.view();
      return v !== null && m.ranges.some(([lo, hi]) => v[m.field] >= lo && v[m.field] <= hi);
    };
    const seen = { yes: false };
    const look = () => {
      seen.yes = there();
      if (seen.yes) window.dispatchEvent(new KeyboardEvent("keyup", { code }));
      else requestAnimationFrame(look);
    };
    requestAnimationFrame(look);
    return seen;
  }, { m: done, code: key });
  await page.keyboard.down(key);
  try {
    await page.waitForFunction((seen) => seen.yes, watch, { polling: "raf", timeout: 15_000 });
  } finally {
    await page.keyboard.up(key);
  }
  expect(await viewOf(page), what).not.toBeNull();
}

/** A spot on the canvas where a drag or a wheel lands on the yard: across the middle, and a little above it, clear of
 * Mr Market's slate, which in a real town can reach up to the middle. */
async function canvasMiddle(page: Page) {
  const box = (await page.locator("canvas").boundingBox())!;
  return { x: box.x + box.width / 2, y: box.y + box.height * 0.4 };
}

/** A 628 px left drag to the left: at 0.0025 rad a pixel, the camera swings a quarter turn right (yaw +pi/2). */
async function quarterTurnLeft(page: Page, at: { x: number; y: number }, reached: Mark, side: string) {
  await page.mouse.move(at.x + 314, at.y);
  await page.mouse.down();
  await page.mouse.move(at.x - 314, at.y, { steps: 5 });
  await page.mouse.up();
  await expect
    .poll(async () => {
      const v = await viewOf(page);
      return v !== null && reached.ranges.some(([lo, hi]) => v[reached.field] >= lo && v[reached.field] <= hi);
    }, { message: `a drag turns the view to the ${side}` })
    .toBe(true);
}

/** The camera at its lowest angle and the furthest distance: by wheel and drag where there is a mouse, else by F and -. */
async function lowestAndFurthest(page: Page, mouse: { x: number; y: number } | null) {
  if (!mouse) {
    await holdUntil(page, "KeyF", { field: "pitch", ranges: [[-0.35, 0.05]] }, "F lowers the camera to its lowest angle");
    await holdUntil(page, "Minus", { field: "distance", ranges: [[11, 11]] }, "- steps back to 11 m");
    return;
  }
  await page.mouse.move(mouse.x, mouse.y);
  for (let i = 0; i < 6; i++) await page.mouse.wheel(0, 100); // 0.8 m a notch: 7 m to 11
  await page.mouse.down();
  await page.mouse.move(mouse.x, mouse.y - 161, { steps: 5 }); // 0.45 - 161 x 0.0025 = 0.0475 rad
  await page.mouse.up();
  await expect.poll(() => viewOf(page), { message: "the wheel steps back to 11 m; a drag up lowers the camera to 0.05" }).toEqual(
    expect.objectContaining({ pitch: expect.closeTo(0.0475, 3), distance: 11 }),
  );
}

/** The four sides, each a quarter turn on from the last. */
const SIDES: Array<[string, Mark | null]> = [
  ["behind", null],
  ["left", { field: "yaw", ranges: [[1.55, Math.PI]] }],
  ["front", { field: "yaw", ranges: [[3.12, Math.PI], [-Math.PI, -1.59]] }],
  ["right", { field: "yaw", ranges: [[-1.59, -0.02]] }],
];

/**
 * S304-AC11: the view turned to each of four sides at the camera's lowest angle (pitch 0.05 rad or just under, where
 * only the aim lifts) and the furthest distance, 11 m (S310 plan decision 9); S303-AC11's caps each time.
 * On desktop a left drag (the capture refused, S310-AC3) and the wheel do it: a drag turns at once, whatever the frame rate (software WebGL at
 * desktop size is slow, and a held key turns by the frame). The phone has no mouse, so it holds F, - and Q.
 * Either way each side is a quarter turn on from the last.
 */
async function countEverySide(page: Page, info: import("@playwright/test").TestInfo, tier: Tier) {
  const mouse = tier === "desktop" ? await canvasMiddle(page) : null;
  await lowestAndFurthest(page, mouse);
  for (const [side, reached] of SIDES) {
    if (reached && mouse) await quarterTurnLeft(page, mouse, reached, side);
    else if (reached) await holdUntil(page, "KeyQ", reached, `Q turns the view to the ${side}`);
    const stats = await peakStats(page);
    const v = (await viewOf(page))!;
    info.annotations.push({
      type: "draw-calls",
      description: `${PLACE} ${tier}, view ${side} (yaw ${v.yaw.toFixed(2)}, tilt ${v.pitch.toFixed(2)}, ${v.distance} m): most of 3 readings ${stats.draws} of ${DRAW_CAP[tier]}, ${stats.triangles} triangles (headless count)`,
    });
    expect(stats.draws, `${tier} draws seen from the ${side}`).toBeLessThanOrEqual(DRAW_CAP[tier]);
    expect(stats.triangles, `${tier} triangles seen from the ${side}`).toBeLessThanOrEqual(TRIANGLE_CAP);
  }
}

/** S104-AC6: the same 30 towers served as the real town, each with a why, so both of its batches are drawn. */
async function flagEveryTower(page: Page, { towers = 30, mixed = false, due = null }: { towers?: number; mixed?: boolean; due?: "six" | null } = {}) {
  const sample = sampleAnswer();
  const town = { ...sample, towers: Array.from({ length: towers }, (_, i) => ({ ...sample.towers[i % sample.towers.length]!, id: `t${i}` })) };
  if (mixed) mix(town.towers as unknown as Array<{ size: Fact; wall: Fact }>);
  await page.route("**/api/world", (r) => r.fulfill({ json: { ...town, mode: "real" } }));
  await page.route("**/api/whys", (r) =>
    r.fulfill({
      json: {
        whys: town.towers.map((t, i) => ({ id: `w${i}`, company: t.id, why: "made up", wrong_if: "made up", written_on: "2026-12-23", wall_then: { value: "unsurveyed", reason: "made up" }, world_rules: "made up", due })),
      },
    }),
  );
}
const marks = (page: Page) => page.evaluate(() => (window as unknown as { __mm: { whyMarks: () => unknown } }).__mm.whyMarks());

const ringsDrawn = (page: Page) => page.evaluate(() => (window as unknown as { __mm: { marks: () => unknown } }).__mm.marks());

/** S112-AC10: every tower with a raven and a dry ditch, the ring with the most triangles. */
async function markEveryTower(page: Page, n = 32) {
  await page.route("**/api/marks", (r) => r.fulfill({ json: marksFor(n) }));
}
const EVERY_MARK = { ravens: 32, wide: 0, narrow: 0, ditch: 32, posts: 0 };
/** S112-AC10: not a ring, but the costliest mark of all is an unknown's four posts and its broken line, so it is counted too. */
async function postEveryTower(page: Page) {
  const unknown = { tier: "unknown", good_years: null, years: null, hurdle: null, reason: "no_report", year_end: null };
  await page.route("**/api/marks", (r) => r.fulfill({ json: marksFor(32, unknown) }));
}
const EVERY_POST = { ravens: 32, wide: 0, narrow: 0, ditch: 0, posts: 32 };

/** S109: `n` made-up followed companies, every other one with no fresh price, so boards and mist both stand. */
const marketOf = (n: number) => ({
  rules_version: "made up",
  as_of: "2026-12-02",
  followed: Array.from({ length: n }, (_, i) => ({
    id: `f${i}`,
    name: `Made Up ${i}`,
    symbol: `F${i}`,
    market: "Oslo",
    held: false,
    price: i % 2 === 0 ? { amount: "40", currency: "NOK", as_of: "2026-12-01", source: "made up", reason: null } : { amount: null, currency: null, as_of: null, source: null, reason: "no price stored" },
  })),
});
const stalls = (page: Page) => page.evaluate(() => (window as unknown as { __mm: { market: () => unknown } }).__mm.market());

/** S110: `n` made-up companies held; `mixed`: books, misty books and gaps by turns; else every one a misty book, the most triangles. */
const libraryOf = (n: number, mixed: boolean) => ({
  companies: Array.from({ length: n }, (_, i) => {
    const read = !mixed || i % 3 !== 2;
    return { id: `c${i}`, name: `Made Up ${i}`, state: read ? "read" : "not_read", year: read ? 2025 : null, too_old: read && (!mixed || i % 3 === 1), newer_refused: false };
  }),
});
const shelves = (page: Page) => page.evaluate(() => (window as unknown as { __mm: { library: () => unknown } }).__mm.library());

/** S109-AC7, S110-AC2: 32 towers with nothing known and twelve stalls in mist, 32 misty books, Mr Market in his
 * costliest look (S316-AC7): the most triangles the yard ever draws. */
async function mistyYard(page: Page) {
  const sample = sampleAnswer();
  const nothing = { value: null, reason: "made up" };
  const towers = Array.from({ length: 32 }, (_, i) => ({ ...sample.towers[i % sample.towers.length]!, id: `t${i}`, size: nothing, wall: { ...nothing, value: "unsurveyed" }, mood: { value: "gloomy", reason: null } }));
  await page.route("**/api/world", (r) => r.fulfill({ json: { ...sample, mode: "real", towers } }));
  const market = marketOf(12);
  await page.route("**/api/market", (r) => r.fulfill({ json: { ...market, followed: market.followed.map((f) => ({ ...f, price: market.followed[1]!.price })) } }));
  await page.route("**/api/library", (r) => r.fulfill({ json: libraryOf(32, false) }));
}

/** S109-AC7, S110-AC2: 32 mixed towers served as the real town, each with a flag and a cracked seal, twelve stalls and a full library: the most the yard ever draws. */
async function fullYard(page: Page) {
  await flagEveryTower(page, { towers: 32, mixed: true, due: "six" });
  await page.route("**/api/market", (r) => r.fulfill({ json: marketOf(12) }));
  await page.route("**/api/library", (r) => r.fulfill({ json: libraryOf(32, true) }));
}

async function countTown(page: Page, info: import("@playwright/test").TestInfo, tier: Tier, towers = 30) {
  await page.goto("/?place=yard");
  await worldReady(page);
  await expect(page.locator("canvas")).toHaveAttribute("data-tier", tier);
  // S313-AC7: counted at the start view (S310-AC7: 0.45 rad; 7 m wide, 11 m on the tall phone).
  expect(await viewOf(page), "the start view").toEqual({ yaw: 0, pitch: 0.45, distance: tier === "desktop" ? 7 : 11 });
  await expect.poll(() => towerCount(page), { message: "the sample town stands" }).toBe(towers);
  await expect.poll(() => modelsState(page), { message: "the models are drawn", timeout: 30_000 }).toBe("drawn");
  // The towers draw on the frame after the answer: wait until the count includes them and holds.
  const stats = await settledStats(page);
  info.annotations.push({ type: "draw-calls", description: `${PLACE} ${tier} with models and the sample town: ${stats.draws} of ${DRAW_CAP[tier]} (headless count)` });
  info.annotations.push({ type: "triangles", description: `${PLACE} ${tier} with models and the sample town: ${stats.triangles} of ${TRIANGLE_CAP} (headless count)` });
  expect(stats.draws, `${tier} draws with ${towers} towers`).toBeLessThanOrEqual(DRAW_CAP[tier]);
  expect(budgetVerdict(stats.triangles, budget.triangles[tier], 1), `${tier} triangles inside the budget`).toBe("ok");
  expect(stats.triangles, `${tier} triangles with the models`).toBeLessThanOrEqual(TRIANGLE_CAP);
}

type Fact = { value: string | null; reason?: string | null };
/** Every pair of known and unknown facts, in place. */
function mix(towers: Array<{ size: Fact; wall: Fact }>) {
  const walls = ["basalt", "timber", "rotted", "not_applicable", "unsurveyed"];
  towers.forEach((t, i) => {
    t.wall = { ...t.wall, value: walls[i % walls.length]!, reason: "made up" };
    t.size = { ...t.size, value: i % 3 === 0 ? null : "medium", reason: "made up" };
  });
}

/** The sample town with every pair of known and unknown facts in it: the town that takes the most tower draws. */
async function mixTheFacts(page: Page) {
  await page.route("**/api/world", async (route) => {
    const res = await route.fetch();
    if (!res.ok()) return route.fulfill({ response: res });
    const world = (await res.json()) as { towers: Array<Record<"size" | "wall", { value: string | null; reason: string | null }>> };
    mix(world.towers);
    return route.fulfill({ response: res, json: world });
  });
}

/** The sample town as it stands on upload day, nothing known yet: the town that takes the most triangles. */
async function knowNothing(page: Page) {
  await page.route("**/api/world", async (route) => {
    const res = await route.fetch();
    if (!res.ok()) return route.fulfill({ response: res });
    const world = (await res.json()) as { towers: Array<Record<"size" | "wall", { value: string | null; reason: string | null }>> };
    for (const t of world.towers) {
      t.wall = { ...t.wall, value: "unsurveyed", reason: "made up" };
      t.size = { ...t.size, value: null, reason: "made up" };
    }
    return route.fulfill({ response: res, json: world });
  });
}

const activeLoops = (page: Page) => page.evaluate(() => (window as unknown as { __mm: { activeLoops(): number | null } }).__mm.activeLoops());

/**
 * S111-AC10: the same yard in a storm, seen from four sides at the lowest camera and the furthest distance. He walks to
 * the bell first, a few steps from the start. The panel is modal, so each side is turned to with it closed, counted
 * clear, then rung and counted again with the rain falling. The rain is the one draw a storm adds.
 */
async function countStorm(page: Page, info: import("@playwright/test").TestInfo, tier: Tier) {
  await walkToBell(page);
  await lowestAndFurthest(page, null);
  for (const [side, reached] of SIDES) {
    if (reached) await holdUntil(page, "KeyQ", reached, `Q turns the view to the ${side}`);
    const clear = await restingStats(page);
    const still = (await activeLoops(page))!;
    await page.keyboard.press("k");
    const panel = page.getByTestId("storm-panel");
    await panel.getByRole("button", { name: "35%", exact: true }).click();
    await expect.poll(() => activeLoops(page), { message: "rain falls" }).toBe(still + 1);
    await expect.poll(async () => (await drawStats(page))?.triangles ?? 0, { message: "the rain is drawn" }).toBeGreaterThan(clear.triangles);
    const stats = await peakStats(page);
    info.annotations.push({ type: "storm", description: `${PLACE} ${tier} storm, view ${side}: clear ${clear.draws} draws ${clear.triangles} triangles, storm ${stats.draws} of ${DRAW_CAP[tier]} draws ${stats.triangles} triangles (headless count)` });
    expect(stats.draws, `${tier} storm draws from the ${side}`).toBeLessThanOrEqual(DRAW_CAP[tier]);
    expect(stats.draws, `the storm adds one draw at most, from the ${side}`).toBeLessThanOrEqual(clear.draws + 1);
    expect(stats.triangles, `${tier} storm triangles from the ${side}`).toBeLessThanOrEqual(TRIANGLE_CAP);
    await page.keyboard.press("Escape");
    await expect(panel).toHaveCount(0);
  }
}

test("S303-AC11, S313-AC7: practice-yard with models and the sample town's keeps at the start view, desktop", async ({ page }, info) => {
  await countTown(page, info, "desktop");
});

/** The fullest yard and the one all in mist at the start view, before the walls had patterns: S316's numbers. */
const PLAIN_WALLS = {
  desktop: { full: { draws: 43, triangles: 83141 }, misty: { draws: 38, triangles: 97637 } },
  phone: { full: { draws: 41, triangles: 76837 }, misty: { draws: 36, triangles: 91333 } },
} as const;
/** S317-AC6: the start view counts no more than it did. */
async function asBefore(page: Page, info: import("@playwright/test").TestInfo, tier: Tier, name: "full" | "misty") {
  await (name === "full" ? fullYard : mistyYard)(page);
  await countTown(page, info, tier, 32);
  const { draws, triangles } = await restingStats(page);
  expect.soft(draws, "draws").toBeLessThanOrEqual(PLAIN_WALLS[tier][name].draws);
  expect.soft(triangles, "triangles").toBeLessThanOrEqual(PLAIN_WALLS[tier][name].triangles);
}
for (const name of ["full", "misty"] as const) {
  test(`S317-AC6: no draw and no triangle more for patterns and windows, the ${name} yard, desktop`, async ({ page }, info) => {
    await page.setViewportSize({ width: 480, height: 300 });
    await asBefore(page, info, "desktop", name);
  });
}

/** S318-AC9: the light draws nothing: the fullest yards count the same at every hour (`?hour` pins it in a test build). */
async function sameAtEveryHour(page: Page, name: "full" | "misty") {
  await (name === "full" ? fullYard : mistyYard)(page);
  const counts: Record<number, unknown> = {};
  for (const hour of [12, 7, 19, 22]) {
    await page.goto(`/?place=yard&hour=${hour}`);
    await worldReady(page);
    await expect.poll(() => towerCount(page)).toBe(32);
    await expect.poll(() => modelsState(page), { timeout: 30_000 }).toBe("drawn");
    await settledStats(page);
    counts[hour] = await restingStats(page);
  }
  for (const hour of [7, 19, 22]) expect(counts[hour], `${hour}:00 against noon`).toEqual(counts[12]);
}
for (const name of ["full", "misty"] as const) {
  test(`S318-AC9: the same counts in every light, the ${name} yard, desktop`, async ({ page }) => {
    await page.setViewportSize({ width: 480, height: 300 });
    await sameAtEveryHour(page, name);
  });
}

test("S104-AC6: a pole and a flag on every tower stay under the caps, desktop", async ({ page }, info) => {
  await flagEveryTower(page);
  await countTown(page, info, "desktop");
  expect(await marks(page)).toEqual({ poles: 30, flags: 30, seals: 0 });
});

test("S108-AC2: under the caps with 32 seals, desktop", async ({ page }, info) => {
  await page.route("**/api/market", (r) => r.fulfill({ json: marketOf(0) }));
  await flagEveryTower(page, { towers: 32, due: "six" });
  await countTown(page, info, "desktop", 32);
  expect(await marks(page)).toEqual({ poles: 32, flags: 32, seals: 32 });
});

test("S108-AC2: the seals are one draw", async ({ page }) => {
  const drawn = async () => {
    await page.goto("/?place=yard");
    await worldReady(page);
    await expect.poll(() => towerCount(page)).toBe(30);
    await expect.poll(() => modelsState(page), { timeout: 30_000 }).toBe("drawn");
    return (await settledStats(page)).draws;
  };
  await page.route("**/api/market", (r) => r.fulfill({ json: marketOf(0) }));
  await flagEveryTower(page);
  const flagged = await drawn();
  await flagEveryTower(page, { due: "six" });
  expect(await drawn()).toBe(flagged + 1);
  expect(await marks(page)).toEqual({ poles: 30, flags: 30, seals: 30 });
});

test("S104-AC6: the poles and the flags are two draws; the practice town, and whys that fail, draw none", async ({ page }) => {
  const drawn = async () => {
    await page.goto("/?place=yard");
    await worldReady(page);
    await expect.poll(() => towerCount(page)).toBe(30);
    await expect.poll(() => modelsState(page), { timeout: 30_000 }).toBe("drawn");
    return (await settledStats(page)).draws;
  };
  await drawn();
  expect(await marks(page), "the practice town").toBeNull();

  await flagEveryTower(page);
  await page.route("**/api/market", (r) => r.fulfill({ json: marketOf(0) })); // S109: the real town has a marketplace too
  const flagged = await drawn();

  await page.route("**/api/whys", (r) => r.fulfill({ json: {} }));
  const read = page.waitForResponse("**/api/whys");
  expect(flagged - (await drawn()), "one draw for the poles, one for the flags, none for whys that fail").toBe(2);
  await read;
  expect(await marks(page)).toBeNull();
});

test("S109-AC12, S110-AC8: no marketplace and no library in practice: none stands and nothing is asked", async ({ page }) => {
  const urls: string[] = [];
  page.on("request", (r) => urls.push(new URL(r.url()).pathname));
  await page.goto("/?place=yard");
  await worldReady(page);
  await expect.poll(() => towerCount(page)).toBe(30);
  expect(await stalls(page)).toBeNull();
  expect(await shelves(page)).toBeNull();
  expect(urls).toContain("/api/world");
  expect(urls.filter((u) => u.startsWith("/api/market") || u.startsWith("/api/library"))).toEqual([]);
});

test.describe("desktop at 720 x 450", () => {
  // Same 16:10 shape as the 1440 x 900 default, so the camera sees the same yard and the same draws; a quarter of the
  // pixels, because software WebGL on the CI runner pays per pixel and four sides at that size ran past the limit.
  test.use({ viewport: { width: 720, height: 450 } });
  test("S304-AC11, S309-AC4: four sides, lowest camera, furthest distance, with the sky, grass and cargo: within the caps, desktop", async ({ page }, info) => {
    test.setTimeout(90_000); // four sides at software-WebGL speed: 42 s seen on CI against the 60 s default
    await refusePointerLock(page);
    await countTown(page, info, "desktop");
    await countEverySide(page, info, "desktop");
  });
  test("S313-AC7: under the caps with mixed facts, desktop", async ({ page }, info) => {
    await mixTheFacts(page);
    await countTown(page, info, "desktop");
  });
  test("S109-AC7, S110-AC2: full yard under the caps with 32 mixed towers, flags, twelve stalls and 32 places, desktop", async ({ page }, info) => {
    await fullYard(page);
    await countTown(page, info, "desktop", 32);
    expect(await marks(page)).toEqual({ poles: 32, flags: 32, seals: 32 });
    expect(await stalls(page)).toEqual({ stalls: 12, boards: 6 });
    expect(await shelves(page)).toEqual({ places: 32, books: 22 });
  });
  test("S109-AC7, S110-AC2: full yard under the caps with 32 towers, twelve stalls and 32 books all in mist, desktop", async ({ page }, info) => {
    await mistyYard(page);
    await countTown(page, info, "desktop", 32);
    expect(await stalls(page)).toEqual({ stalls: 12, boards: 0 });
    expect(await shelves(page)).toEqual({ places: 32, books: 32 });
  });
  test("S314-AC6: under the caps with people: the yard all in mist from every side, desktop", async ({ page }, info) => {
    test.setTimeout(90_000);
    await refusePointerLock(page);
    await mistyYard(page);
    await countTown(page, info, "desktop", 32);
    await countEverySide(page, info, "desktop");
  });
  test("S314-AC6: under the caps with people: the full yard from every side, desktop", async ({ page }, info) => {
    test.setTimeout(90_000);
    await refusePointerLock(page);
    await fullYard(page);
    await countTown(page, info, "desktop", 32);
    await countEverySide(page, info, "desktop");
  });
  test("S112-AC10: the ravens and rings are one draw, and the practice town has its own", async ({ page }) => {
    const drawn = async () => {
      await page.goto("/?place=yard");
      await worldReady(page);
      await expect.poll(() => towerCount(page)).toBe(30);
      await expect.poll(() => modelsState(page), { timeout: 30_000 }).toBe("drawn");
      return (await settledStats(page)).draws;
    };
    const practice = await drawn();
    await expect.poll(() => ringsDrawn(page), "one raven, and every kind of ring").toEqual({ ravens: 1, wide: expect.any(Number), narrow: expect.any(Number), ditch: expect.any(Number), posts: expect.any(Number) });

    // A bank has no ring, and with no new report there is nothing at all to draw: exactly the one draw fewer.
    const banks = marksFor(0);
    const { towers } = sampleAnswer();
    await page.route("**/api/marks", (r) => r.fulfill({ json: { ...banks, towers: towers.map((t) => ({ id: t.id, report: null, returns: NO_RECORD_FOR_A_BANK })) } }));
    expect(practice - (await drawn())).toBe(1);
    expect(await ringsDrawn(page), "nothing in the scene, so no count").toBeNull();
  });

  test("S112-AC5: the practice yard draws each tower's ring and the one raven", async ({ page }) => {
    await page.goto("/?place=yard");
    await worldReady(page);
    await expect.poll(() => towerCount(page)).toBe(30);
    const mine = new Set(sampleAnswer().towers.map((t) => t.id));
    const of = (tier: string) => sampleMarks().towers.filter((t) => mine.has(t.id) && t.returns.tier === tier).length;
    await expect.poll(() => ringsDrawn(page)).toEqual({ ravens: 1, wide: of("strong"), narrow: of("mixed"), ditch: of("thin"), posts: of("unknown") });
  });

  test("S112-AC9: no answer: posts, no raven", async ({ page, problems }) => {
    await page.route("**/api/marks", (r) => r.fulfill({ status: 503, json: { error: "made up" } }));
    const asked = page.waitForResponse("**/api/marks");
    await page.goto("/?place=yard");
    await worldReady(page);
    await asked;
    await expect.poll(() => towerCount(page)).toBe(30);
    await expect.poll(() => ringsDrawn(page)).toEqual({ ravens: 0, wide: 0, narrow: 0, ditch: 0, posts: 30 });
    await expect(page.getByTestId("town-line")).toHaveCount(0); // the yard is as before
    // The browser's own line for the refused call is expected; anything else fails.
    for (let i = problems.length - 1; i >= 0; i -= 1) if (/Failed to load resource: the server responded/.test(problems[i]!)) problems.splice(i, 1);
  });
  test("S313-AC7: under the caps with nothing known, desktop", async ({ page }, info) => {
    await knowNothing(page);
    await countTown(page, info, "desktop");
  });
});

test.describe("desktop at 480 x 300", () => {
  // The same 16:10 shape again, so the same yard and draws, with under half the pixels: a storm is counted twice from
  // each side, clear and in the rain, and at 720 x 450 that ran past the limit on a slow CI runner.
  // S111's own two yards are counted with every mark of S112 on top: the same yards, and more in them.
  test.use({ viewport: { width: 480, height: 300 } });
  test("S111-AC10, S112-AC10: under the caps with every mark: a raven and a ditch on 32 towers of the full yard, in a storm, desktop", async ({ page }, info) => {
    test.setTimeout(90_000);
    await fullYard(page);
    await markEveryTower(page);
    await countTown(page, info, "desktop", 32);
    await expect.poll(() => ringsDrawn(page)).toEqual(EVERY_MARK);
    await countStorm(page, info, "desktop");
  });
  test("S111-AC10, S112-AC10, S316-AC7: under the caps with every mark: a raven and four posts on 32 towers of the misty yard, in a storm, desktop", async ({ page }, info) => {
    test.setTimeout(90_000);
    await mistyYard(page);
    await postEveryTower(page);
    await countTown(page, info, "desktop", 32);
    await expect.poll(() => ringsDrawn(page)).toEqual(EVERY_POST);
    await countStorm(page, info, "desktop");
  });
  test("S112-AC10: under the caps with every mark: a raven and a ditch on 32 towers of the misty yard, in a storm, desktop", async ({ page }, info) => {
    test.setTimeout(90_000);
    await mistyYard(page);
    await markEveryTower(page);
    await countTown(page, info, "desktop", 32);
    await expect.poll(() => ringsDrawn(page)).toEqual(EVERY_MARK);
    await countStorm(page, info, "desktop");
  });
});

test.describe("phone at 390 px", () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  test("S303-AC11, S313-AC7: practice-yard with models and the sample town's keeps at the start view, phone", async ({ page }, info) => {
    await countTown(page, info, "phone");
  });
  for (const name of ["full", "misty"] as const) {
    test(`S317-AC6: no draw and no triangle more for patterns and windows, the ${name} yard, phone`, async ({ page }, info) => {
      await asBefore(page, info, "phone", name);
    });
  }
  for (const name of ["full", "misty"] as const) {
    test(`S318-AC9: the same counts in every light, the ${name} yard, phone`, async ({ page }) => {
      await sameAtEveryHour(page, name);
    });
  }
  test("S313-AC7: under the caps with mixed facts, phone", async ({ page }, info) => {
    await mixTheFacts(page);
    await countTown(page, info, "phone");
  });
  test("S109-AC7, S110-AC2: full yard under the caps with 32 mixed towers, flags, twelve stalls and 32 places, phone", async ({ page }, info) => {
    await fullYard(page);
    await countTown(page, info, "phone", 32);
    expect(await stalls(page)).toEqual({ stalls: 12, boards: 6 });
    expect(await shelves(page)).toEqual({ places: 32, books: 22 });
  });
  test("S109-AC7, S110-AC2: full yard under the caps with 32 towers, twelve stalls and 32 books all in mist, phone", async ({ page }, info) => {
    await mistyYard(page);
    await countTown(page, info, "phone", 32);
    expect(await stalls(page)).toEqual({ stalls: 12, boards: 0 });
    expect(await shelves(page)).toEqual({ places: 32, books: 32 });
  });
  test("S314-AC6: under the caps with people: the yard all in mist from every side, phone", async ({ page }, info) => {
    test.setTimeout(90_000);
    await mistyYard(page);
    await countTown(page, info, "phone", 32);
    await countEverySide(page, info, "phone");
  });
  test("S314-AC6: under the caps with people: the full yard from every side, phone", async ({ page }, info) => {
    test.setTimeout(90_000);
    await fullYard(page);
    await countTown(page, info, "phone", 32);
    await countEverySide(page, info, "phone");
  });
  test("S111-AC10, S112-AC10: under the caps with every mark: a raven and a ditch on 32 towers of the full yard, in a storm, phone", async ({ page }, info) => {
    test.setTimeout(90_000);
    await fullYard(page);
    await markEveryTower(page);
    await countTown(page, info, "phone", 32);
    await expect.poll(() => ringsDrawn(page)).toEqual(EVERY_MARK);
    await countStorm(page, info, "phone");
  });
  test("S111-AC10, S112-AC10, S316-AC7: under the caps with every mark: a raven and four posts on 32 towers of the misty yard, in a storm, phone", async ({ page }, info) => {
    test.setTimeout(90_000);
    await mistyYard(page);
    await postEveryTower(page);
    await countTown(page, info, "phone", 32);
    await expect.poll(() => ringsDrawn(page)).toEqual(EVERY_POST);
    await countStorm(page, info, "phone");
  });
  test("S112-AC10: under the caps with every mark: a raven and a ditch on 32 towers of the misty yard, in a storm, phone", async ({ page }, info) => {
    test.setTimeout(90_000);
    await mistyYard(page);
    await markEveryTower(page);
    await countTown(page, info, "phone", 32);
    await expect.poll(() => ringsDrawn(page)).toEqual(EVERY_MARK);
    await countStorm(page, info, "phone");
  });
  test("S313-AC7: under the caps with nothing known, phone", async ({ page }, info) => {
    await knowNothing(page);
    await countTown(page, info, "phone");
  });
  test("S104-AC6: a pole and a flag on every tower stay under the caps, phone", async ({ page }, info) => {
    await flagEveryTower(page);
    await countTown(page, info, "phone");
    expect(await marks(page)).toEqual({ poles: 30, flags: 30, seals: 0 });
  });
  test("S108-AC2: under the caps with 32 seals, phone", async ({ page }, info) => {
    await flagEveryTower(page, { towers: 32, due: "six" });
    await countTown(page, info, "phone", 32);
    expect(await marks(page)).toEqual({ poles: 32, flags: 32, seals: 32 });
  });
  test("S304-AC11, S309-AC4: four sides, lowest camera, furthest distance, with the sky, grass and cargo: within the caps, phone", async ({ page }, info) => {
    test.setTimeout(90_000); // four sides at software-WebGL speed: 42 s seen on CI against the 60 s default
    await countTown(page, info, "phone");
    await countEverySide(page, info, "phone");
  });
});

/**
 * S319-AC12: the courtyard, with the yard's fullest towns (32 towers with every mark, twelve stalls) served as the real
 * town with no `?place=`, as live. Counted headless from every side: inside the wall by the bell, clear and then in the
 * storm, and outside it south and east. The caps are perf/budgets.json's for the courtyard; these are headless counts.
 */
const courtyard = readBudgets(JSON.parse(readFileSync(new URL("../../perf/budgets.json", import.meta.url), "utf8"))).places.courtyard!;
const BY_THE_BELL = "4.4,30.4";
const OUTSIDE = [["south of the gate", "0,72"], ["east of the wall", "72,0"]] as const;
const MODEL_BYTES = 3 * 1024 * 1024;

async function courtyardStands(page: Page, at: string, rings: unknown) {
  await page.goto(`/?at=${at}`);
  await worldReady(page);
  await expect.poll(() => page.evaluate(() => (window as unknown as { __mm: { place: string } }).__mm.place)).toBe("courtyard");
  await expect.poll(() => towerCount(page)).toBe(32);
  await expect.poll(() => modelsState(page), { message: "the models are drawn", timeout: 30_000 }).toBe("drawn");
  await expect.poll(() => ringsDrawn(page)).toEqual(rings);
  await expect.poll(async () => ((await stalls(page)) as { stalls: number } | null)?.stalls).toBe(12);
  await settledStats(page);
}

/** Each of the four sides, lowest camera, furthest out; `storm` also rings the bell and counts the rain. */
async function countCourtyard(page: Page, info: import("@playwright/test").TestInfo, where: string, storm: boolean) {
  const within = (stats: { draws: number; triangles: number }, what: string) => {
    info.annotations.push({ type: "draw-calls", description: `courtyard desktop ${what}: ${stats.draws} of ${courtyard.draws.desktop} draws, ${stats.triangles} of ${courtyard.triangles.desktop} triangles (headless count)` });
    expect(stats.draws, `draws, ${what}`).toBeLessThanOrEqual(courtyard.draws.desktop);
    expect(stats.triangles, `triangles, ${what}`).toBeLessThanOrEqual(courtyard.triangles.desktop);
  };
  await lowestAndFurthest(page, null);
  for (const [side, reached] of SIDES) {
    if (reached) await holdUntil(page, "KeyQ", reached, `Q turns the view to the ${side}`);
    const clear = await restingStats(page);
    within(clear, `${where}, view ${side}, clear`);
    if (!storm) continue;
    await page.keyboard.press("k");
    const panel = page.getByTestId("storm-panel");
    await panel.getByRole("button", { name: "35%", exact: true }).click();
    await expect.poll(async () => (await drawStats(page))?.triangles ?? 0, { message: "the rain is drawn" }).toBeGreaterThan(clear.triangles);
    within(await peakStats(page), `${where}, view ${side}, storm`);
    await page.keyboard.press("Escape");
    await expect(panel).toHaveCount(0);
  }
}

test.describe("courtyard at 480 x 300", () => {
  test.use({ viewport: { width: 480, height: 300 } });
  for (const [name, serve, mark, rings] of [
    ["mixed towers, flags, seals, ravens and ditches", fullYard, markEveryTower, EVERY_MARK],
    ["nothing known, ravens and posts, all in mist", mistyYard, postEveryTower, EVERY_POST],
  ] as const) {
    test(`S319-AC12: budget inside the wall, clear and storm: 32 towers, ${name}`, async ({ page }, info) => {
      test.setTimeout(90_000);
      await serve(page);
      await mark(page);
      let bytes = 0;
      const sized: Promise<void>[] = [];
      page.on("response", (r) => {
        if (r.url().endsWith(".glb")) sized.push(r.body().then((b) => void (bytes += b.length)));
      });
      await courtyardStands(page, BY_THE_BELL, rings);
      await Promise.all(sized);
      info.annotations.push({ type: "model-bytes", description: `courtyard desktop: ${bytes} bytes of models (headless count)` });
      expect(bytes).toBeGreaterThan(0);
      expect(bytes).toBeLessThanOrEqual(MODEL_BYTES);
      await countCourtyard(page, info, "inside by the bell", true);
    });
  }
  test("S319-AC12: budget outside the wall: 32 towers with every mark", async ({ page }, info) => {
    test.setTimeout(90_000);
    await fullYard(page);
    await markEveryTower(page);
    for (const [where, at] of OUTSIDE) {
      await courtyardStands(page, at, EVERY_MARK);
      await countCourtyard(page, info, `outside, ${where}`, false);
    }
  });
});
