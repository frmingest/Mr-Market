import { FAKE_API } from "../../playwright.auth";
import { courtyardSpots } from "../../src/places/courtyard/plan";
import { courtyardWords as W } from "../../src/places/courtyard/words";
import { yardSpots } from "../../src/places/practice-yard/plan";
import { shellWords } from "../../src/data/words/shell";
import { stormWords } from "../../src/data/words/storm";
import { towerLayout } from "../../src/world/towerLayout";
import { drawStats, expect, figureAt, modelsState, test, towerCount, worldReady } from "../support/fixtures";
import { marksFor } from "../support/marks";
import { sampleAnswer } from "../support/walk";

/**
 * S319-AC1, AC5, AC6, AC11, AC13: the great courtyard against the built app. The demo stack serves the sample town, so a
 * real town is the same answer marked "real", served with no `?place=`, as live. `?at=x,z` (test builds) starts the hero
 * beside a thing, so no test walks across the courtyard.
 */

test.beforeEach(() => {
  test.skip(FAKE_API, "no gated server, so no signed-in root");
});
test.use({ viewport: { width: 720, height: 450 } });

type Page = import("@playwright/test").Page;
type Mm = { __mm: { place: string; knocked(): string | null; marks(): unknown; whyMarks(): unknown; cart(): string } };

const sample = sampleAnswer();
const REAL = { ...sample, mode: "real" };
const placeName = (page: Page) => page.evaluate(() => (window as unknown as Mm).__mm.place);
const townLine = (page: Page) => page.getByTestId("town-line");
const opening = (page: Page) => page.getByTestId("opening-line");
/** A file only the courtyard asks for: its own code and its castle. */
const COURTYARD_FILE = /\/assets\/(CourtyardScene-[^/]+\.js|keep-[^/]+\.glb)/;
const CODE = /\/assets\/CourtyardScene-[^/]+\.js/;

async function realTown(page: Page, answer: unknown = REAL) {
  await page.route("**/api/world", (r) => r.fulfill({ json: answer }));
}
function requests(page: Page): string[] {
  const urls: string[] = [];
  page.on("request", (r) => urls.push(new URL(r.url()).pathname));
  return urls;
}
/** The Plain view before anyone knows the town: the waiting line, no place's name, nothing about towers. */
async function onlyOpening(page: Page) {
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(W.opening);
  await expect(page.getByRole("main")).toHaveText(W.opening);
  await expect(page.getByText("Practice yard")).toHaveCount(0);
  await expect(page.getByText(W.empty)).toHaveCount(0);
}
async function inTheCourtyard(page: Page, url = "/") {
  await page.goto(url);
  await worldReady(page);
  await expect.poll(() => placeName(page)).toBe("courtyard");
}
async function walksWest(page: Page) {
  const from = (await figureAt(page))!.x;
  await page.keyboard.down("ArrowLeft");
  await expect.poll(async () => (await figureAt(page))!.x, { message: "he walks" }).toBeLessThan(from - 0.3);
  await page.keyboard.up("ArrowLeft");
}

test("S319-AC1, S319-AC13: a computer with the real town waits, then walks the Courtyard; Plain view and reader name it", async ({ page }) => {
  const urls = requests(page);
  let answer = () => {};
  const held = new Promise<void>((done) => (answer = done));
  await page.route("**/api/world", async (r) => {
    await held;
    await r.fulfill({ json: REAL });
  });
  await page.goto("/");
  await expect(opening(page)).toHaveText(W.opening);
  await expect(page.locator("canvas"), "no town is drawn before the answer").toHaveCount(0);
  // The Plain view names no town yet, and says nothing of its towers.
  await page.keyboard.press("v");
  await onlyOpening(page);
  await page.keyboard.press("v");
  expect(urls.filter((u) => COURTYARD_FILE.test(u)), "nothing of the courtyard before the town is known").toEqual([]);
  answer();
  await worldReady(page);
  await expect.poll(() => placeName(page)).toBe("courtyard");
  await expect(opening(page)).toHaveCount(0);
  await expect(page.getByTestId("world-label")).toHaveText(W.name);
  await expect(page.getByTestId("live-region")).toHaveText(W.name);
  await expect(page.locator("canvas")).toHaveAttribute("aria-label", new RegExp(`^${W.name}\\. `));
  await expect.poll(() => towerCount(page)).toBe(30);
  expect(urls.some((u) => /\/keep-[^/]+\.glb$/.test(u)), "the castle is fetched").toBe(true);
  await expect.poll(() => figureAt(page)).toEqual({ x: courtyardSpots.arrival.x, z: courtyardSpots.arrival.z });

  // By keyboard: V opens the Plain view and closes it; the view names the place and lists every tower.
  await page.keyboard.press("v");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(W.name);
  await expect(page.getByTestId("town-plain").getByRole("listitem")).toHaveCount(sample.towers.length);
  await expect(page.getByText(/Closed\. Nothing inside/)).toHaveCount(0);
  await page.keyboard.press("v");
  await worldReady(page);
  await expect(page.getByTestId("world-label")).toHaveText(W.name);
});

test("S319-AC1: without WebGL, a computer waiting for the answer reads the waiting line and no town", async ({ page }) => {
  await page.addInitScript(() => {
    const real = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, kind: string, ...rest: unknown[]) {
      return /webgl/i.test(kind) ? null : (real as (...a: unknown[]) => unknown).call(this, kind, ...rest);
    } as typeof real;
  });
  let answer = () => {};
  const held = new Promise<void>((done) => (answer = done));
  await page.route("**/api/world", async (r) => {
    await held;
    await r.fulfill({ json: REAL });
  });
  await page.goto("/");
  await onlyOpening(page);
  answer();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(W.name);
  await expect(page.getByTestId("town-plain").getByRole("listitem")).toHaveCount(sample.towers.length);
});

test("S319-AC1: the practice town and a failed answer open the yard and fetch no courtyard file", async ({ page }) => {
  const urls = requests(page);
  await page.goto("/");
  await worldReady(page);
  await expect.poll(() => towerCount(page)).toBe(30);
  expect(await placeName(page)).toBe("practice-yard");
  await expect(page.getByTestId("world-label")).toHaveText("Practice yard");
  await expect.poll(() => modelsState(page), { timeout: 30_000 }).toBe("drawn");

  await realTown(page, { broken: true });
  await page.reload();
  await worldReady(page);
  await expect(townLine(page)).toHaveText(shellWords.townFailed);
  expect(await placeName(page)).toBe("practice-yard");
  await expect(opening(page)).toHaveCount(0);
  expect(urls.filter((u) => COURTYARD_FILE.test(u))).toEqual([]);
});

test.describe("a phone", () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  test("S319-AC1: a phone with the real town walks the yard and fetches no courtyard file", async ({ page }) => {
    const urls = requests(page);
    await realTown(page);
    await page.goto("/");
    await worldReady(page);
    await expect.poll(() => towerCount(page)).toBe(30);
    expect(await placeName(page)).toBe("practice-yard");
    await expect(page.getByTestId("world-label")).toHaveText("Practice yard");
    await expect.poll(() => modelsState(page), { timeout: 30_000 }).toBe("drawn");
    expect(urls.filter((u) => COURTYARD_FILE.test(u))).toEqual([]);
  });
});

/** Beside the answer's first tower, just south of it, in either place. */
function besideFirst(spots: typeof courtyardSpots): string {
  const t = towerLayout(sample.towers as never, spots.towers).placed[0]!;
  return `${t.x.toFixed(2)},${(t.z + t.side / 2 + 0.5).toFixed(2)}`;
}

test("S319-AC5: the same answer drawn in yard and courtyard says the same of every tower", async ({ page }) => {
  test.setTimeout(90_000);
  // Unknown walls and sizes are the sample town's own; every tower also has a why, a record and a report.
  await realTown(page);
  await page.route("**/api/whys", (r) =>
    r.fulfill({ json: { whys: sample.towers.map((t, i) => ({ id: `w${i}`, company: t.id, why: "made up", wrong_if: "made up", written_on: "2026-12-23", wall_then: { value: "unsurveyed", reason: "made up" }, world_rules: "made up", due: i === 0 ? "six" : null })) } }),
  );
  const marks = marksFor(sample.towers.length);
  await page.route("**/api/marks", (r) => r.fulfill({ json: { ...marks, towers: marks.towers.map((m, i) => ({ ...m, id: sample.towers[i]!.id })) } }));

  const read = async (url: string, place: string) => {
    await page.goto(url);
    await worldReady(page);
    await expect.poll(() => placeName(page)).toBe(place);
    await expect.poll(() => towerCount(page)).toBe(30);
    await expect.poll(() => page.evaluate(() => (window as unknown as Mm).__mm.whyMarks())).not.toBeNull();
    await expect.poll(() => page.evaluate(() => (window as unknown as Mm).__mm.marks())).toMatchObject({ ravens: 30 });
    await page.getByTestId("knock-plate").getByRole("button").click();
    const card = await page.getByRole("dialog").innerText();
    const said = await page.evaluate(() => {
      const mm = (window as unknown as Mm).__mm;
      return { knocked: mm.knocked(), marks: mm.marks(), whyMarks: mm.whyMarks() };
    });
    await page.keyboard.press("Escape");
    await page.keyboard.press("v");
    const rows = await page.getByTestId("town-plain").getByRole("listitem").allInnerTexts();
    return { card, said, rows };
  };
  const courtyard = await read(`/?at=${besideFirst(courtyardSpots)}`, "courtyard");
  const yard = await read(`/?place=yard&at=${besideFirst(yardSpots)}`, "practice-yard");
  expect(courtyard.said.knocked).toBe(sample.towers[0]!.id);
  expect(courtyard).toEqual(yard);
});

test("S319-AC5, S111-AC4: the storm reads the same groups in courtyard and yard", async ({ page }) => {
  await realTown(page);
  const groups = async (url: string, place: string) => {
    await page.goto(url);
    await worldReady(page);
    await expect.poll(() => placeName(page)).toBe(place);
    await expect(page.getByTestId("knock-plate")).toContainText(stormWords.name);
    await page.keyboard.press("k");
    const panel = page.getByTestId("storm-panel");
    await panel.getByRole("button", { name: "35%", exact: true }).click();
    await expect(panel.getByRole("heading")).toHaveText(stormWords.fell.replace("{fall}", "35%"));
    await expect(panel.locator("details", { hasText: stormWords.groups.strong })).toContainText(" to ");
    return panel.locator("details").allTextContents();
  };
  const beside = (s: typeof courtyardSpots) => `${s.bell.x},${(s.bell.z + 1.4).toFixed(2)}`;
  const courtyard = await groups(`/?at=${beside(courtyardSpots)}`, "courtyard");
  const yard = await groups(`/?place=yard&at=${beside(yardSpots)}`, "practice-yard");
  expect(courtyard.length).toBeGreaterThan(1);
  expect(courtyard).toEqual(yard);
});

test("S319-AC6, S319-AC13: the cart, the bell, the advisors, the marketplace and the bookcase each work by keyboard", async ({ page }) => {
  test.setTimeout(90_000);
  await realTown(page);
  await page.route("**/api/market", (r) =>
    r.fulfill({ json: { rules_version: "made up", as_of: "2026-12-02", followed: [{ id: "f", name: "Made Up", symbol: "F", market: "Oslo", held: false, price: { amount: null, currency: null, as_of: null, source: null, reason: "no price stored" } }] } }),
  );
  await page.route("**/api/library", (r) => r.fulfill({ json: { companies: [{ id: "c", name: "Made Up", state: "not_read", year: null, too_old: false, newer_refused: false }] } }));

  // S101: Mr Market stands by the arrival, and "Weigh it" opens the worth panel, with no walk.
  await inTheCourtyard(page);
  await expect.poll(() => page.evaluate(() => (window as unknown as Mm).__mm.cart())).not.toBe("none");
  const weigh = page.getByRole("button", { name: "Weigh it" });
  await weigh.press("Enter");
  const worth = page.getByRole("dialog", { name: "Weigh his price" });
  await expect(worth.getByRole("heading", { name: "Weigh his price" })).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(worth).toHaveCount(0);
  await expect(weigh).toBeFocused();

  const { bell, market, library, people } = courtyardSpots;
  const person = (id: string) => people.find((p) => p.id === id)!;
  const things = [
    { at: [bell.x, bell.z + 1.4], name: "Storm bell", panel: "storm-panel" },
    { at: [person("oracle").x, person("oracle").z + 1.2], name: "The Oracle", panel: "talk-panel" },
    { at: [person("partner").x, person("partner").z + 1.2], name: "The Partner", panel: "talk-panel" },
    { at: [market.x, market.z + market.d / 2 + 1], name: "Marketplace", panel: "market-panel" },
    // The bookcase is turned a quarter to face the road, so its long side runs north to south.
    { at: [library.x - library.d / 2 - 1, library.z], name: "Library", panel: "library-list" },
  ] as const;

  for (const thing of things) {
    await inTheCourtyard(page, `/?at=${thing.at[0].toFixed(2)},${thing.at[1].toFixed(2)}`);
    await expect(page.getByTestId("knock-plate"), thing.name).toContainText(thing.name);
    await page.keyboard.press("k"); // every plate's key
    await expect(page.getByTestId(thing.panel), thing.name).toBeVisible();
  }
});

test("S319-AC11: with the courtyard's model files held back, he walks and every tower shows, then they arrive", async ({ page }) => {
  await realTown(page);
  let release = () => {};
  const held = new Promise<void>((done) => (release = done));
  await page.route(/\/assets\/(keep|horizon|forest)-[^/]+\.glb$/, async (r) => {
    await held;
    await r.continue();
  });
  await inTheCourtyard(page);
  await expect.poll(() => towerCount(page)).toBe(30);
  expect(await modelsState(page)).toBe("loading");
  await walksWest(page);
  await expect(townLine(page)).toHaveCount(0);
  release();
  await expect.poll(() => modelsState(page), { timeout: 30_000 }).toBe("drawn");
});

test("S319-AC11: with the courtyard's model files failed, plain shapes stand in, he walks and every fact shows", async ({ page, problems }) => {
  await realTown(page);
  await page.route(/\/assets\/(keep|horizon|forest)-[^/]+\.glb$/, (r) => r.fulfill({ status: 404, body: "" }));
  await inTheCourtyard(page);
  await expect.poll(() => towerCount(page)).toBe(30);
  await expect.poll(() => modelsState(page), { timeout: 30_000 }).toBe("failed");
  await expect.poll(async () => (await drawStats(page))?.draws ?? 0).toBeGreaterThan(0);
  await walksWest(page);
  await expect(townLine(page)).toHaveCount(0);
  problems.length = 0; // the browser's own lines for the files this test refused
});

for (const [what, answer] of [
  ["cannot be loaded", { status: 404, body: "" }],
  ["cannot be drawn", { status: 200, contentType: "application/javascript", body: "export default function Broken() { throw new Error('made up'); }" }],
] as const) {
  test(`S319-AC11: courtyard code that ${what} opens the yard and says so`, async ({ page, problems }) => {
    await realTown(page);
    await page.route(CODE, (r) => r.fulfill(answer));
    await page.goto("/");
    await worldReady(page);
    await expect(townLine(page)).toHaveText(W.failed);
    expect(await placeName(page)).toBe("practice-yard");
    await expect(page.getByTestId("world-label")).toHaveText("Practice yard");
    await expect.poll(() => towerCount(page)).toBe(30);
    await walksWest(page);
    problems.length = 0; // the browser's and React's own lines for the code this test broke
  });
}
