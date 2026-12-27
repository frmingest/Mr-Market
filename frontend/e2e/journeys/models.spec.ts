import { FAKE_API } from "../../playwright.auth";
import { drawStats, expect, figureAt, modelsState, test, towerCount, worldReady } from "../support/fixtures";

/**
 * S303-AC6 and S303-AC12 against the built yard: the models never hold the yard back, a failed model file leaves the
 * shapes with no line and no page error, and the dressing is the same whatever the town. S303-AC11's file count is here
 * too: a cold load fetches the yard's six model files (the sixth is S314's people) and nothing else, 2 MB or less together. S309-AC6's fallback:
 * when the props file fails, S301's plain boxes draw in place of the cargo piles.
 */

test.beforeEach(() => {
  test.skip(FAKE_API, "no gated server, so no signed-in root");
});

const GLB = /\/assets\/[^/]+\.glb$/;
const STALL = /\/assets\/holding-stall-[^/]+\.glb$/;

test("S303-AC12: with every model file held back, the shapes draw and walk at once; the models come in after", async ({ page }) => {
  const held: (() => Promise<void>)[] = [];
  await page.route(GLB, (route) => {
    held.push(() => route.continue());
  });
  await page.goto("/");
  await worldReady(page);
  expect(await modelsState(page), "nothing is in yet").toBe("loading");
  const start = await figureAt(page);
  await page.keyboard.down("ArrowLeft");
  await expect.poll(async () => (await figureAt(page))?.x ?? 0, { message: "the shape figure walks" }).toBeLessThan((start?.x ?? 0) - 0.5);
  await page.keyboard.up("ArrowLeft");
  await expect(page.getByTestId("town-line")).toHaveCount(0);
  await expect.poll(() => held.length, { message: "all six files were asked for" }).toBe(6);
  for (const go of held) await go();
  await expect.poll(() => modelsState(page), { message: "the models come in", timeout: 30_000 }).toBe("drawn");
});

test("S303-AC12: a model file that fails leaves the shapes for that part, shows no line and raises no page error", async ({ page, problems }) => {
  await page.route(STALL, (route) => route.fulfill({ status: 404, body: "" }));
  const refused = page.waitForResponse((r) => STALL.test(new URL(r.url()).pathname) && r.status() === 404);
  await page.goto("/");
  await worldReady(page);
  await refused;
  await expect.poll(() => modelsState(page), { message: "the stall's group failed", timeout: 30_000 }).toBe("failed");
  await expect.poll(async () => (await drawStats(page))?.draws ?? 0, { message: "the yard still draws" }).toBeGreaterThan(0);
  const start = await figureAt(page);
  await page.keyboard.down("ArrowLeft");
  await expect.poll(async () => (await figureAt(page))?.x ?? 0, { message: "the figure still walks" }).toBeLessThan((start?.x ?? 0) - 0.5);
  await page.keyboard.up("ArrowLeft");
  await expect(page.getByTestId("town-line")).toHaveCount(0);
  await expect(page.getByRole("alert")).toHaveCount(0);
  // Two console lines are expected, each removed once: the browser prints the 404, and the loader reports the file it
  // could not load (the error the boundary caught). Only console lines are matched, so an uncaught page error, a second
  // 404 or any other line still fails the test through the problems fixture.
  const expected = [/^console\.error: Failed to load resource: the server responded with a status of 404/, /^console\.error: .*Could not load \/assets\/holding-stall-/];
  for (const e of expected) {
    const i = problems.findIndex((p) => e.test(p));
    if (i >= 0) problems.splice(i, 1);
  }
});

const SCENERY = /\/assets\/scenery-[^/]+\.glb$/;

test("S309-AC6: with the props file failing, the plain boxes stand in for the cargo piles and the yard walks, with no line", async ({ page, problems }) => {
  await page.route(SCENERY, (route) => route.fulfill({ status: 404, body: "" }));
  const refused = page.waitForResponse((r) => SCENERY.test(new URL(r.url()).pathname) && r.status() === 404);
  await page.goto("/");
  await worldReady(page);
  await refused;
  await expect.poll(() => modelsState(page), { message: "the props group failed", timeout: 30_000 }).toBe("failed");
  await expect.poll(async () => (await drawStats(page))?.draws ?? 0, { message: "the yard still draws" }).toBeGreaterThan(0);
  const start = await figureAt(page);
  await page.keyboard.down("ArrowLeft");
  await expect.poll(async () => (await figureAt(page))?.x ?? 0, { message: "the figure still walks" }).toBeLessThan((start?.x ?? 0) - 0.5);
  await page.keyboard.up("ArrowLeft");
  await expect(page.getByTestId("town-line")).toHaveCount(0);
  await expect(page.getByRole("alert")).toHaveCount(0);
  // As for the stall above: the browser's 404 line and the loader's line are expected once each; anything else fails.
  const expected = [/^console\.error: Failed to load resource: the server responded with a status of 404/, /^console\.error: .*Could not load \/assets\/scenery-/];
  for (const e of expected) {
    const i = problems.findIndex((p) => e.test(p));
    if (i >= 0) problems.splice(i, 1);
  }
});

test("S303-AC11: a cold load fetches the yard's six model files and nothing else, 2 MB or less together", async ({ page }) => {
  const files = new Map<string, number>();
  page.on("response", async (r) => {
    if (!GLB.test(new URL(r.url()).pathname)) return;
    const body = await r.body().catch(() => Buffer.alloc(0));
    files.set(new URL(r.url()).pathname, body.length);
  });
  await page.goto("/");
  await worldReady(page);
  await expect.poll(() => modelsState(page), { timeout: 30_000 }).toBe("drawn");
  await expect.poll(() => files.size).toBe(6);
  await page.waitForLoadState("networkidle"); // a seventh file asked for late would still be counted
  expect(files.size).toBe(6);
  const names = [...files.keys()].map((p) => p.replace(/^\/assets\//, "").replace(/-[A-Za-z0-9_-]{8}\.glb$/, ""));
  expect(names.sort()).toEqual(["Rogue_Hooded", "forest", "holding-stall", "horizon", "people", "scenery"]);
  const total = [...files.values()].reduce((a, b) => a + b, 0);
  test.info().annotations.push({ type: "model-bytes", description: `${total} bytes on a cold load` });
  expect(total).toBeLessThanOrEqual(2 * 1024 * 1024);
});

test("S303-AC6: the sample town, an empty town and a failed answer are all dressed: the dressing never waits on the answer", async ({ page }) => {
  await page.goto("/?place=yard");
  await worldReady(page);
  await expect.poll(() => towerCount(page)).toBe(30);
  await expect.poll(() => modelsState(page), { timeout: 30_000 }).toBe("drawn");
  await page.route("**/api/world", (route) =>
    route.fetch().then(async (res) => route.fulfill({ response: res, json: { ...(await res.json()), towers: [], mode: "real", note: "Nothing stored yet." } })),
  );
  await page.reload();
  await worldReady(page);
  await expect.poll(() => towerCount(page)).toBe(0);
  await expect.poll(() => modelsState(page), { timeout: 30_000 }).toBe("drawn");
  await page.unroute("**/api/world");
  await page.route("**/api/world", (route) => route.fulfill({ json: { broken: true } }));
  await page.reload();
  await worldReady(page);
  await expect(page.getByTestId("town-line")).toHaveText("The town could not be fetched");
  await expect.poll(() => modelsState(page), { timeout: 30_000 }).toBe("drawn");
});
