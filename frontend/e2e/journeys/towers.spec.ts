import { readFileSync } from "node:fs";
import { FAKE_API } from "../../playwright.auth";
import { drawStats, expect, test, towerCount, worldReady } from "../support/fixtures";

/**
 * S302-AC11, AC12 and AC13: the world answer's towers in the yard. The demo stack runs in sample mode, so the plain
 * cold load gets the 30-tower sample town. Other answers are routed in the browser (S302 plan decision 11). A failed
 * answer is a body of the wrong shape, not a 5xx or an abort: either of those writes a console error the guard rejects.
 */

const sample = JSON.parse(readFileSync(new URL("../../../fixtures/worlds/sample-town.json", import.meta.url), "utf8"))["/world"];

test.beforeEach(() => {
  test.skip(FAKE_API, "no gated server, so no signed-in root");
});

async function serve(page: import("@playwright/test").Page, body: unknown) {
  await page.route("**/api/world", (route) => route.fulfill({ json: body }));
}

test("S302-AC11: the hook counts 30 towers in the sample town", async ({ page }) => {
  await page.goto("/");
  await worldReady(page);
  await expect.poll(() => towerCount(page), { message: "the yard drew the sample town" }).toBe(30);
  await expect.poll(async () => (await drawStats(page))?.draws ?? 0).toBeGreaterThan(0);
  await expect(page.getByTestId("town-line")).toHaveCount(0);
  await expect(page.getByRole("heading", { name: "Practice yard" })).toBeVisible();
});

test("S302-AC11: past 32 towers, 32 stand and one line points to the Plain view", async ({ page }) => {
  const towers = Array.from({ length: 35 }, (_, i) => ({ ...sample.towers[i % sample.towers.length], id: `X${i}` }));
  await serve(page, { ...sample, towers });
  await page.goto("/");
  await worldReady(page);
  await expect.poll(() => towerCount(page)).toBe(32);
  await expect(page.getByTestId("town-line")).toHaveText("3 more in the Plain view");
});

test("S302-AC12: a failed answer leaves the yard with one plain line and no towers", async ({ page }) => {
  await serve(page, { broken: true });
  await page.goto("/");
  await worldReady(page);
  await expect(page.getByTestId("town-line")).toHaveText("The town could not be fetched");
  await expect.poll(() => towerCount(page)).toBe(0);
  await expect.poll(async () => (await drawStats(page))?.draws ?? 0, { message: "the yard still opens" }).toBeGreaterThan(0);
});

test("S302-AC13: an empty town shows the answer's note as one plain line", async ({ page }) => {
  const note = "No holdings are stored yet, so there are no towers.";
  await serve(page, { ...sample, mode: "real", towers: [], note });
  await page.goto("/?place=yard");
  await worldReady(page);
  await expect(page.getByTestId("town-line")).toHaveText(note);
  await expect.poll(() => towerCount(page)).toBe(0);
});

test("S302-AC14: the Plain view lists every tower in order, unknowns with their reasons", async ({ page }) => {
  await page.goto("/");
  await worldReady(page);
  await expect.poll(() => towerCount(page)).toBe(30);
  await page.getByRole("button", { name: "Plain view" }).click();
  const rows = page.getByTestId("town-plain").getByRole("listitem");
  await expect(rows).toHaveCount(sample.towers.length);
  const text = await rows.allTextContents();
  sample.towers.forEach((t: { name: string; size: { value: string; reason: string }; wall: { value: string; reason: string } }, i: number) => {
    expect(text[i], `row ${i} is ${t.name}`).toContain(t.name);
    for (const f of [t.size, t.wall]) {
      if (f.reason) expect(text[i]).toContain(f.reason);
      if (f.value === "unknown" || f.value === "unsurveyed") expect(text[i]).toContain("unknown");
    }
  });
  await expect(page.getByText("Nothing here yet")).toHaveCount(0);
});

test("S302-AC14: with no towers the Plain view keeps Nothing here yet and shows the answer's note", async ({ page }) => {
  const note = "No holdings are stored yet, so there are no towers.";
  await serve(page, { ...sample, mode: "real", towers: [], note });
  await page.goto("/?place=yard");
  await worldReady(page);
  await expect.poll(() => towerCount(page)).toBe(0);
  await page.getByRole("button", { name: "Plain view" }).click();
  await expect(page.getByText("Nothing here yet")).toBeVisible();
  await expect(page.getByTestId("town-plain-line")).toHaveText(note);
});

test("S302-AC12: a failed answer shows the plain failed line in the Plain view", async ({ page }) => {
  await serve(page, { broken: true });
  await page.goto("/");
  await worldReady(page);
  await expect(page.getByTestId("town-line")).toHaveText("The town could not be fetched");
  await page.getByRole("button", { name: "Plain view" }).click();
  await expect(page.getByTestId("town-plain-line")).toHaveText("The town could not be fetched");
  await expect(page.getByTestId("town-plain")).toHaveCount(0);
});
