import type { Page } from "@playwright/test";
import { FAKE_API } from "../../playwright.auth";
import { yardPlan } from "../../src/places/practice-yard/plan";
import { expect, figureAt, test, worldReady } from "../support/fixtures";
import { sampleAnswer } from "../support/walk";

/** S110: walk up to the library. The stack serves the sample town, so the real town and its answers are routed here. */

test.beforeEach(() => {
  test.skip(FAKE_API, "no gated server, so no signed-in root");
});

// A quarter of the pixels: the walk is paced by the software renderer (as towers.spec.ts does).
test.use({ viewport: { width: 720, height: 450 } });

/** Holds one arrow until `there` is true: the library is wide, so no exact spot is needed on a slow machine. */
async function walkUntil(page: Page, key: string, there: () => Promise<boolean>) {
  await page.keyboard.down(key);
  try {
    await expect.poll(there, { timeout: 40_000, intervals: [100] }).toBe(true);
  } finally {
    await page.keyboard.up(key);
  }
}

const HOSTILE = '<img src=x onerror="window.hit=1"> Kites';
const LINES = ["operating_profit", "interest_paid", "profit_to_ordinary", "ordinary_equity", "total_assets", "cash", "borrowings", "capital_spending", "shares"];
const year = (end: string, over: Record<string, string | null>) => ({
  year_end: end,
  currency: "NOK",
  source: "made up",
  figures: LINES.map((line) => {
    const value = line in over ? over[line]! : "1234567890";
    return { line, value, reason: value === null ? "not_found" : null };
  }),
});
const panel = (page: Page) => page.getByTestId("library-panel");

test("S110-AC1, S110-AC4, S110-AC6: walk up, look in, open a company, walk on", async ({ page, problems }) => {
  test.setTimeout(90_000); // one walk of about 12 m at the software renderer's pace
  const town = { fail: false, held: true };
  const place = { year: 2025, too_old: false, newer_refused: false };
  await page.route("**/api/world", (r) => r.fulfill({ json: { ...sampleAnswer(), mode: "real" } }));
  await page.route("**/api/library", (r) =>
    r.fulfill({ json: { companies: town.held ? [{ id: "a", name: "Pip's Lemonade", state: "read", ...place }, { id: "b", name: HOSTILE, state: "not_read", ...place, year: null }] : [] } }),
  );
  await page.route("**/api/library/a", (r) =>
    town.fail
      ? r.abort()
      : r.fulfill({ json: { id: "a", name: "Pip's Lemonade", newer_refused: false, published_on: "2026-03-20", link: "https://newsweb.oslobors.no/message/1", years: [year("2025-12-31", { interest_paid: null }), year("2024-12-31", { cash: "950000" })] } }),
  );
  await page.goto("/");
  await worldReady(page);
  await expect.poll(() => page.evaluate(() => (window as unknown as { __mm: { library: () => unknown } }).__mm.library())).toEqual({ places: 2, books: 1 });

  // AC1: the plate, then the panel by K. North first, past the cart and the cargo, then east along the shelf's south side.
  const home = yardPlan.library;
  const plate = page.getByTestId("knock-plate").filter({ hasText: "Library" });
  await walkUntil(page, "ArrowUp", async () => (await figureAt(page))!.z < home.z + home.d / 2 + 2.5);
  await walkUntil(page, "ArrowRight", async () => (await figureAt(page))!.x > home.x - home.w / 2 + 0.3);
  await walkUntil(page, "ArrowUp", () => plate.isVisible());
  await expect(plate).toContainText("Look in (K)");
  await page.keyboard.press("k");
  await expect(panel(page)).toHaveAccessibleName("Library");
  await expect(plate).toBeHidden();
  const rows = page.getByTestId("library-list").getByRole("listitem");
  await expect(rows).toHaveCount(2);
  await expect(rows.nth(0)).toContainText("Pip's Lemonade2025");
  await expect(rows.nth(1)).toContainText(`${HOSTILE}Not read yet`);
  expect(await page.evaluate(() => (window as unknown as { hit?: number }).hit)).toBeUndefined();

  // A book that does not come says so, and the panel still works.
  town.fail = true;
  const openPip = page.getByRole("button", { name: "Open: Pip's Lemonade" });
  await openPip.click();
  await expect(page.getByTestId("library-line")).toHaveText("The library did not answer");
  problems.length = 0; // the browser logs the request this test cut off
  town.fail = false;
  await page.getByRole("button", { name: "All books" }).click();

  // AC4: the years, newest first; a figure the report lacks is said to be missing.
  await openPip.click();
  const table = page.getByTestId("library-figures");
  await expect(panel(page)).toHaveAccessibleName("Pip's Lemonade");
  await expect(panel(page).getByRole("heading", { name: "Pip's Lemonade" })).toBeFocused();
  await expect(table.getByRole("columnheader")).toHaveText(["2025 NOK", "2024 NOK"]);
  await expect(table.getByRole("row", { name: /^Interest paid/ })).toContainText("not found");
  await expect(table.getByRole("row", { name: /^Cash/ })).toContainText(/1\s235\smillion\s*0\.95\smillion/);
  // AC6: where it comes from. The link is not pressed: tests go nowhere outside.
  await expect(panel(page)).toContainText(/Published 20\sMar\s2026/);
  const link = page.getByRole("link", { name: "Read it on Newsweb" });
  await expect(link).toHaveAttribute("href", "https://newsweb.oslobors.no/message/1");
  await expect(link).toHaveAttribute("rel", "noopener noreferrer");

  // AC1: Esc and "Walk on" close it; walking away takes the plate with it.
  await page.keyboard.press("Escape");
  await expect(panel(page)).toHaveCount(0);
  const lookIn = page.getByRole("button", { name: "Look in: Library" });
  await expect(lookIn).toBeFocused();
  await lookIn.click();
  await panel(page).getByRole("button", { name: "Walk on" }).click();
  await expect(panel(page)).toHaveCount(0);
  await walkUntil(page, "ArrowDown", async () => (await plate.count()) === 0);
});
