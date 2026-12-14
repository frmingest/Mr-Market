import { readFileSync } from "node:fs";
import { FAKE_API } from "../../playwright.auth";
import { cartLook, drawStats, expect, modelsState, test, worldReady } from "../support/fixtures";

/**
 * S101-AC1, AC2 and AC29: Mr Market's cart in the yard, one look at a time, counted headless (software WebGL). Each test
 * serves the sample town cut down to one tower of the wanted mood (S101 plan decision 11), so the cart shows that tower.
 * The draw count with the cart stays under S303's caps (70 desktop, 45 phone). Headless counts, not a real GPU's.
 */

const sample = JSON.parse(readFileSync(new URL("../../../fixtures/worlds/sample-town.json", import.meta.url), "utf8"))["/world"];
const CAP = 70;

test.beforeEach(() => {
  test.skip(FAKE_API, "no gated server, so no signed-in root");
});

function oneTower(mood: string) {
  const t = sample.towers.find((x: { mood: { value: string } }) => x.mood.value === mood);
  if (!t) throw new Error(`the sample town has no ${mood} tower`);
  return { ...sample, towers: [t] };
}

async function settledDraws(page: import("@playwright/test").Page): Promise<number> {
  let last = -1;
  let draws = 0;
  await expect
    .poll(async () => {
      draws = (await drawStats(page))?.draws ?? 0;
      const same = draws > 0 && draws === last;
      last = draws;
      return same;
    }, { message: "the draw count has settled", intervals: [300] })
    .toBe(true);
  return draws;
}

for (const mood of ["gloomy", "glum", "cheery", "giddy", "masked", "asleep"] as const) {
  const ac = mood === "masked" ? "S101-AC2" : mood === "asleep" ? "S101-AC29" : "S101-AC1";
  test(`${ac}: the cart draws the ${mood} look within the yard's draw cap`, async ({ page }, info) => {
    await page.route("**/api/world", (route) => route.fulfill({ json: oneTower(mood) }));
    await page.goto("/");
    await worldReady(page);
    await expect.poll(() => cartLook(page), { message: "the cart shows the tower's look" }).toBe(mood);
    await expect.poll(() => modelsState(page), { timeout: 30_000 }).toBe("drawn");
    const draws = await settledDraws(page);
    info.annotations.push({ type: "draw-calls", description: `practice-yard desktop, one ${mood} tower and the cart: ${draws} of ${CAP} (headless)` });
    expect(draws).toBeLessThanOrEqual(CAP);
  });
}

test("S101-AC1: the sample town's cart shows one of the six looks, never none", async ({ page }) => {
  await page.goto("/");
  await worldReady(page);
  await expect.poll(() => cartLook(page)).toMatch(/^(gloomy|glum|cheery|giddy|masked|asleep)$/);
});
