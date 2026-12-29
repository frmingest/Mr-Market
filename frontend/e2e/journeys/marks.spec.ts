import type { Page } from "@playwright/test";
import { FAKE_API } from "../../playwright.auth";
import { marksWords as W } from "../../src/data/words/marks";
import { expect, figureAt, test, towerCount, worldReady } from "../support/fixtures";
import { sampleMarks } from "../support/marks";
import { sampleAnswer, STEP_MS } from "../support/walk";

/**
 * S112-AC2, AC6, AC9 and AC13: the raven's and the returns record's lines, on the card and in the Plain view. The demo
 * stack serves the sample town and its practice marks: one raven, on Pip's Lemonade. The card test walks to a tower,
 * so it is @slow (nightly): CI's software renderer walks at about 0.4 m/s (walk.ts).
 */

async function holdUntil(page: Page, key: string, seen: () => Promise<unknown>) {
  await page.keyboard.down(key);
  try {
    await seen();
  } finally {
    await page.keyboard.up(key);
  }
  await page.waitForTimeout(3 * STEP_MS); // the hero comes to rest
}

/** Opened, without a further scroll: the question shows whole under the company's name, and the last line above
 * the buttons, or above the card's foot where the buttons follow the lines. */
async function seenWhole(page: Page, at: string) {
  await expect(page.getByTestId("tower-card").locator(".mark-how")).toHaveAttribute("open", "");
  await page.waitForTimeout(3 * STEP_MS); // the scroll the toggle asks for
  const gap = await page.getByTestId("tower-card").evaluate((card) => {
    const r = (q: string) => card.querySelector(q)!.getBoundingClientRect();
    const last = card.querySelector(".mark-how p:last-of-type")!.getBoundingClientRect();
    return { underTheName: r("h2").bottom - r("summary").top, overTheFoot: last.bottom - Math.min(r(".tower-card-buttons").top, card.getBoundingClientRect().bottom) };
  });
  expect(gap.underTheName, `${at}: the question is under the name`).toBeLessThanOrEqual(1);
  expect(gap.overTheFoot, `${at}: the last line is hidden`).toBeLessThanOrEqual(1);
}

test.beforeEach(() => {
  test.skip(FAKE_API, "no gated server, so no signed-in root");
});

const RAVEN = "New yearly report, published 20 Nov 2026";
const RECORD = "Returns record (proxy): 4 of 5 years at 10% or better";
const spaces = (s: string) => s.replace(/\u00a0/g, " ");
type NamedTower = { id: string; name: string };
const pip = () => (sampleAnswer().towers as unknown as NamedTower[]).find((t) => t.id === "pip")!;

async function plainView(page: Page) {
  if (page.viewportSize()!.width > 720) await page.setViewportSize({ width: 720, height: 450 }); // the phone keeps its own
  await page.goto("/");
  await worldReady(page);
  await expect.poll(() => towerCount(page)).toBe(30);
  await page.getByRole("button", { name: "Plain view" }).click();
}

test("S112-AC2, S112-AC14: the Plain view says the raven's line and each record under its tower @phone", async ({ page }) => {
  await plainView(page);
  const row = page.getByTestId("town-plain").getByRole("listitem").filter({ hasText: pip().name });
  await expect.poll(async () => spaces(await row.innerText())).toContain(RAVEN);
  await expect(row.getByTestId("mark-record")).toContainText(RECORD);
  await expect(page.getByTestId("mark-raven"), "one raven in the practice town").toHaveCount(1);
  await expect(page.getByTestId("mark-record").filter({ hasText: W.unknown }).first()).toBeVisible();
  await expect(page.getByTestId("mark-record").filter({ hasText: W.bank }).first()).toBeVisible();

  const how = row.locator("summary");
  await expect(how).toHaveAccessibleName(W.howOf.replace("{name}", pip().name));
  expect((await how.boundingBox())!.height).toBeGreaterThanOrEqual(44);
  await expect(row.getByText(W.limits)).toBeHidden();
  await how.focus();
  await page.keyboard.press("Enter");
  for (const line of [W.leases, W.limits, W.wet, W.dry, W.rule.replace("{rule}", "returns_record_v1")]) await expect(row.getByText(line)).toBeVisible();
  await expect.poll(async () => spaces(await row.innerText())).toContain("The last report year ended 31 Dec 2025.");
});

test("S112-AC9: no answer: the Plain view says so once, and all else is as before", async ({ page, problems }) => {
  await page.route("**/api/marks", (r) => r.fulfill({ status: 503, json: { error: "made up" } }));
  await plainView(page);
  await expect(page.getByTestId("town-plain-reports")).toHaveText(W.failed);
  await expect(page.getByTestId("mark-record")).toHaveCount(0);
  await expect(page.getByTestId("mark-raven")).toHaveCount(0);
  await expect(page.getByTestId("town-plain").getByRole("listitem")).toHaveCount(30);
  // The browser's own line for the refused call is expected; anything else fails.
  for (let i = problems.length - 1; i >= 0; i -= 1) if (/Failed to load resource: the server responded/.test(problems[i]!)) problems.splice(i, 1);
});

test("S112-AC2, S112-AC14, S112-AC15: the card on a phone: two lines and the question, and it still fits and scrolls", { tag: "@slow" }, async ({ page }) => {
  test.setTimeout(300_000);
  await page.setViewportSize({ width: 390, height: 844 });
  // Pip's tower moved to the front row, a few metres nearer the start: index 27 of the yard's rows of eight.
  const town = sampleAnswer();
  const towers = (town.towers as unknown as NamedTower[]).filter((t) => t.id !== "pip");
  towers.splice(27, 0, pip());
  await page.route("**/api/world", (r) => r.fulfill({ json: { ...town, towers } }));
  await page.route("**/api/marks", (r) => r.fulfill({ json: sampleMarks() }));
  await page.goto("/");
  await worldReady(page);
  // A short step west, then north between the guard and the scout until the plate names it. Each key is held until
  // something shows, so no exact spot is needed.
  await holdUntil(page, "ArrowLeft", async () => expect.poll(async () => (await figureAt(page))!.x, { timeout: 30_000 }).toBeLessThan(-0.4));
  await holdUntil(page, "ArrowUp", () => expect(page.getByTestId("knock-plate")).toContainText(pip().name, { timeout: 90_000 }));
  await page.keyboard.press("k");

  const card = page.getByTestId("tower-card");
  await expect(card.getByRole("heading")).toHaveText(pip().name);
  const added = card.getByTestId("tower-card-marks");
  await expect.poll(async () => spaces(await added.innerText()).split(/\n+/), { message: "two lines and the question, no more" }).toEqual([RAVEN, RECORD, W.how]);
  const order = await card.evaluate((el) => [...el.querySelectorAll("[data-testid]")].map((e) => e.getAttribute("data-testid")));
  expect(order.indexOf("tower-card-marks")).toBeGreaterThan(order.indexOf("tower-card-walls"));
  await added.locator("summary").click();
  await seenWhole(page, "390 x 844");
  const box = (await card.boundingBox())!;
  expect(box.x).toBeGreaterThanOrEqual(0);
  expect(box.x + box.width).toBeLessThanOrEqual(390);
  expect(box.y + box.height).toBeLessThanOrEqual(844);
  await expect(card.getByRole("button", { name: "Walk on" })).toBeInViewport();

  // Short screens: a phone held sideways and a small window. Closed, then opened afresh.
  for (const viewport of [{ width: 844, height: 390 }, { width: 720, height: 450 }]) {
    await added.locator("summary").click();
    await expect(added.getByText(W.dry)).toBeHidden();
    await page.setViewportSize(viewport);
    await card.evaluate((el) => (el.scrollTop = 0));
    await added.locator("summary").click();
    await seenWhole(page, `${viewport.width} x ${viewport.height}`);
    const shown = (await card.boundingBox())!;
    for (const name of ["Plain view", /^Sound/]) {
      const b = (await page.getByRole("button", { name }).boundingBox())!;
      expect(shown.x + shown.width <= b.x || shown.y + shown.height <= b.y, `the card lies over ${name}`).toBe(true);
    }
    expect((await card.boundingBox())!.y + (await card.boundingBox())!.height).toBeLessThanOrEqual(viewport.height);
    await card.getByRole("button", { name: "Walk on" }).scrollIntoViewIfNeeded();
    await expect(card.getByRole("button", { name: "Walk on" })).toBeInViewport();
  }
});
