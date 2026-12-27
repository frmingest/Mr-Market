import type { Locator, Page } from "@playwright/test";
import { FAKE_API } from "../../playwright.auth";
import { marketWords as W } from "../../src/data/words/market";
import { yardPlan } from "../../src/places/practice-yard/plan";
import { expect, figureAt, test, worldReady } from "../support/fixtures";
import { sampleAnswer } from "../support/walk";

/**
 * S109: walk up to the marketplace, look in, find a company, follow it, stop following. The stack serves the sample
 * town, so the real town and the marketplace's answers are routed here; the server's own rules are pytest's. CI's
 * software renderer walks slowly, so finding and following are two tests, each well inside its time.
 */

test.beforeEach(() => {
  test.skip(FAKE_API, "no gated server, so no signed-in root");
});

// A quarter of the pixels: the walk is paced by the software renderer (as towers.spec.ts does).
test.use({ viewport: { width: 720, height: 450 } });

const HOSTILE = '<img src=x onerror="window.hit=1"> Kites';
const panel = (page: Page) => page.getByTestId("market-panel");
const line = (page: Page) => page.getByTestId("market-line");
const stalls = (page: Page) => page.evaluate(() => (window as unknown as { __mm: { market: () => unknown } }).__mm.market());
const price = { amount: "40", currency: "NOK", as_of: "2026-12-01", source: "made up", reason: null };

/** Holds one arrow until `there` is true: the hall is wide, so no exact spot is needed on a slow machine. */
async function walkUntil(page: Page, key: string, there: () => Promise<boolean>) {
  await page.keyboard.down(key);
  try {
    await expect.poll(there, { timeout: 40_000, intervals: [100] }).toBe(true);
  } finally {
    await page.keyboard.up(key);
  }
}

/** A made-up marketplace that remembers what is followed; `failNext` makes the next press get no answer. */
async function marketTown(page: Page) {
  const sample = sampleAnswer();
  const state = { sent: [] as string[], failNext: false, noPriceNext: false, followed: [] as Array<{ id: string; name: string; symbol: string; market: string; held: boolean; price: typeof price }> };
  const rows = [
    { name: "Pip's Lemonade", symbol: "PIP.OL", market: "Oslo" },
    { name: HOSTILE, symbol: "KITE", market: "US" },
  ];
  await page.route("**/api/world", (r) => r.fulfill({ json: { ...sample, mode: "real" } }));
  await page.route("**/api/market", (r) => r.fulfill({ json: { rules_version: "made up", as_of: "2026-12-01", followed: state.followed } }));
  await page.route("**/api/market/**", async (r) => {
    const req = r.request();
    const path = new URL(req.url()).pathname;
    state.sent.push(`${req.method()} ${path} ${req.postData() ?? ""}`.trim());
    if (state.failNext) {
      state.failNext = false;
      return r.abort();
    }
    if (req.method() === "DELETE") {
      state.followed = state.followed.filter((f) => !path.endsWith(f.id));
      return r.fulfill({ status: 204 });
    }
    if (path.endsWith("/search")) return r.fulfill({ json: { listings: (req.postDataJSON() as { text: string }).text === "pip" ? rows : [] } });
    if (state.noPriceNext) {
      state.noPriceNext = false;
      return r.fulfill({ status: 422, json: { error: "no_price" } });
    }
    const row = rows.find((l) => l.symbol === (req.postDataJSON() as { symbol: string }).symbol)!;
    const item = { id: `f-${row.symbol}`, ...row, held: false, price };
    state.followed.push(item);
    return r.fulfill({ status: 201, json: item });
  });
  return state;
}

/** Loads the real town and walks up to the marketplace, until its plate shows. */
async function atMarket(page: Page) {
  const town = await marketTown(page);
  await page.goto("/?place=yard");
  await worldReady(page);
  await expect.poll(() => stalls(page)).toEqual({ stalls: 0, boards: 0 });
  const hall = yardPlan.market;
  const plate = page.getByTestId("knock-plate").filter({ hasText: "Marketplace" });
  // Up the path first, past the two advisors (S314), then west to the hall's side.
  await walkUntil(page, "ArrowUp", async () => (await figureAt(page))!.z < hall.z + hall.d / 2 + 1.5);
  await walkUntil(page, "ArrowLeft", () => plate.isVisible());
  return { town, plate };
}

test("S109-AC1, S109-AC2, S109-AC3, S109-AC11, S109-AC13: walk up, look in, find, walk on", async ({ page, problems }) => {
  test.setTimeout(90_000); // one walk of about 9 m at the software renderer's pace
  const { town, plate } = await atMarket(page);

  // AC1: the plate, then the panel by K.
  await expect(page.getByTestId("knock-plate")).toContainText("Look in (K)");
  await page.keyboard.press("k");
  await expect(panel(page)).toHaveAccessibleName("Marketplace");
  await expect(page.getByTestId("knock-plate")).toBeHidden();
  await expect(page.getByTestId("market-none")).toHaveText(W.none);

  // AC3, AC13: typing sends nothing and moves nothing; a bad length is refused with one line and sends nothing.
  const box = page.getByLabel(W.label);
  await expect(box).toBeFocused();
  const at = await figureAt(page);
  await page.keyboard.type("wasdkv p", { delay: 20 });
  await expect(box).toHaveValue("wasdkv p");
  expect(await figureAt(page)).toEqual(at);
  await box.fill(" p ");
  await box.press("Enter");
  await expect(line(page)).toHaveText(W.refused.length);
  expect(town.sent).toEqual([]);

  // AC2: a failed search says so; nothing found says so; then the rows, with no price.
  await box.fill("pip");
  town.failNext = true;
  await box.press("Enter");
  await expect(line(page)).toHaveText("The search did not answer");
  problems.length = 0; // the browser logs the request this test cut off
  await box.fill("quokka");
  await box.press("Enter");
  await expect(line(page)).toHaveText("No match in Oslo or the US");
  await box.fill("pip");
  await page.getByRole("button", { name: W.find, exact: true }).click();
  const found = page.getByTestId("market-found");
  await expect(found.getByRole("listitem")).toHaveCount(2);
  await expect(found.getByRole("listitem").first()).toContainText("Pip's Lemonade, PIP.OL, Oslo");
  await expect(found).not.toContainText("40");
  expect(town.sent).toEqual(["pip", "quokka", "pip"].map((text) => `POST /api/market/search ${JSON.stringify({ text })}`)); // AC3: one each
  // AC11: markup is text.
  await expect(found.getByRole("listitem").nth(1)).toContainText(HOSTILE);
  expect(await page.evaluate(() => (window as unknown as { hit?: number }).hit)).toBeUndefined();

  // AC1: Esc and "Walk on" close it; focus is back on the plate; walking away takes the plate with it.
  await page.keyboard.press("Escape");
  await expect(panel(page)).toHaveCount(0);
  const lookIn = page.getByRole("button", { name: "Look in: Marketplace" });
  await expect(lookIn).toBeFocused();
  await lookIn.click();
  await panel(page).getByRole("button", { name: W.walkOn }).click();
  await expect(panel(page)).toHaveCount(0);
  await walkUntil(page, "ArrowDown", async () => (await plate.count()) === 0);
});

test("S109-AC4, S109-AC6, S109-AC11: at the marketplace, follow a company and stop following it", async ({ page, problems }) => {
  test.setTimeout(90_000); // one walk of about 9 m at the software renderer's pace
  const { town } = await atMarket(page);
  await page.keyboard.press("k");
  await expect(page.getByTestId("market-none")).toHaveText(W.none);
  await page.getByLabel(W.label).fill("pip");
  await page.getByRole("button", { name: W.find, exact: true }).click();
  const found = page.getByTestId("market-found");
  await expect(found.getByRole("listitem")).toHaveCount(2);

  // AC4: a follow with no usable price stores nothing, draws no stall and says why.
  town.noPriceNext = true;
  await page.getByRole("button", { name: `${W.follow}: Pip's Lemonade` }).click();
  await expect(line(page)).toHaveText(W.refused.no_price);
  problems.length = 0; // the browser logs the 422 this test asked for
  await expect(page.getByTestId("market-none")).toHaveText(W.none);
  expect(await stalls(page)).toEqual({ stalls: 0, boards: 0 });

  // AC4: a follow lists the company with its price and day, and its stall stands without a reload.
  await page.evaluate(() => void ((window as unknown as { kept: number }).kept = 1));
  await page.getByRole("button", { name: `${W.follow}: Pip's Lemonade` }).click();
  const mine = page.getByTestId("market-followed");
  await expect(mine).toContainText(/Pip's Lemonade\s*40\.00\sNOK, 1\sDec\s2026/);
  await expect(line(page)).toHaveText("Pip's Lemonade has a stall.");
  await expect(found.getByRole("listitem").first()).toContainText("Already here");
  await expect(panel(page).getByRole("heading", { name: "Marketplace" })).toBeFocused();
  await expect.poll(() => stalls(page)).toEqual({ stalls: 1, boards: 1 });
  expect(await page.evaluate(() => (window as unknown as { kept?: number }).kept)).toBe(1);

  // AC11: a followed name with markup is text too. The panel covers everything: the Plain view cannot be pressed under it.
  await page.getByRole("button", { name: `${W.follow}: ${HOSTILE}` }).click();
  await expect(mine.getByRole("listitem")).toHaveCount(2);
  await expect(mine).toContainText(HOSTILE);
  expect(await page.evaluate(() => (window as unknown as { hit?: number }).hit)).toBeUndefined();
  const under = (await page.locator(".plain-view-button").boundingBox())!;
  await page.mouse.click(under.x + under.width / 2, under.y + under.height / 2);
  await expect(panel(page)).toBeVisible();
  await page.getByRole("button", { name: `${W.stop}: ${HOSTILE}` }).click();
  await expect(mine.getByRole("listitem")).toHaveCount(1);

  // AC6: stop following takes the row and the stall away.
  await page.getByRole("button", { name: `${W.stop}: Pip's Lemonade` }).click();
  await expect(page.getByTestId("market-none")).toHaveText(W.none);
  await expect.poll(() => stalls(page)).toEqual({ stalls: 0, boards: 0 });
  expect(town.sent.at(-1)).toBe("DELETE /api/market/followed/f-PIP.OL");
});

/** Every one of these, as drawn now, is 44 px or more each way. */
async function bigEnough(targets: Locator[]) {
  for (const target of targets) {
    const box = (await target.boundingBox())!;
    expect(Math.min(box.width, box.height), (await target.getAttribute("aria-label")) ?? "").toBeGreaterThanOrEqual(44);
  }
}

/** Presses Tab until the target has focus; `fine` must hold at every stop. */
async function tabTo(page: Page, target: Locator, fine: () => Promise<boolean> = async () => true) {
  for (let i = 0; i < 12 && !(await target.evaluate((b) => b === document.activeElement)); i++) {
    await page.keyboard.press("Tab");
    expect(await fine()).toBe(true);
  }
  await expect(target).toBeFocused();
}

test("S109-AC13: Plain view, keys and phone: find, follow and stop with the keys alone", async ({ page }) => {
  const town = await marketTown(page);
  await page.goto("/?place=yard");
  await worldReady(page);
  await page.keyboard.press("v");
  const lookIn = page.getByRole("button", { name: "Look in: Marketplace" });
  await expect(lookIn).toBeVisible();
  await tabTo(page, lookIn);
  await page.keyboard.press("Enter");

  // Focus moves in, to the box; Find, then the first row's Follow, are the next stops.
  await expect(page.getByLabel(W.label)).toBeFocused();
  await page.keyboard.type("pip");
  await page.keyboard.press("Tab");
  await expect(page.getByRole("button", { name: W.find, exact: true })).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page.getByTestId("market-found").getByRole("listitem")).toHaveCount(2);
  await page.keyboard.press("Tab");
  await expect(page.getByRole("button", { name: `${W.follow}: Pip's Lemonade` })).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(line(page)).toHaveText("Pip's Lemonade has a stall.");
  await expect(page.getByTestId("market-followed")).toContainText("Pip's Lemonade");
  await expect(panel(page).getByRole("heading", { name: "Marketplace" })).toBeFocused();
  await bigEnough([...(await panel(page).getByRole("button").all()), page.getByLabel(W.label)]);

  // Round to Stop following by Tab; no button of the page behind takes focus on the way.
  const stop = page.getByRole("button", { name: `${W.stop}: Pip's Lemonade` });
  await tabTo(page, stop, () => page.evaluate(() => document.activeElement === document.body || document.activeElement?.closest("dialog") !== null));
  await page.keyboard.press("Enter");
  await expect(page.getByTestId("market-none")).toHaveText(W.none);
  expect(town.followed).toEqual([]);

  // Focus goes back to the button he came by.
  await page.keyboard.press("Escape");
  await expect(panel(page)).toHaveCount(0);
  await expect(lookIn).toBeFocused();
});

test.describe("on a large screen", () => {
  test.use({ viewport: { width: 1600, height: 900 } });
  test("S109-AC16: a striped cloth, the search and his stalls side by side, and no bare white", async ({ page }) => {
    const town = await marketTown(page);
    town.followed.push(
      { id: "f-1", name: "Pip's Lemonade", symbol: "PIP.OL", market: "Oslo", held: false, price },
      { id: "f-2", name: "Quokka Kites", symbol: "KITE", market: "US", held: false, price: { ...price, amount: null, reason: "price is older than 10 days" } as unknown as typeof price },
    );
    await page.goto("/?place=yard");
    await worldReady(page);
    await page.keyboard.press("v");
    await page.getByRole("button", { name: "Look in: Marketplace" }).click();
    const cards = page.getByTestId("market-followed").getByRole("listitem");
    await expect(cards).toHaveCount(2);

    const box = (await panel(page).boundingBox())!;
    expect(box.width).toBeGreaterThan(900);
    const find = (await page.getByLabel(W.label).boundingBox())!;
    const [first, second] = [(await cards.nth(0).boundingBox())!, (await cards.nth(1).boundingBox())!];
    expect(first.x).toBeGreaterThan(find.x + find.width);
    expect(second.x).toBeGreaterThan(first.x + first.width);
    // A price is on its board; the one that is not known has none.
    await expect(cards.nth(0).locator(".market-board")).toHaveText(/40\.00\sNOK, 1\sDec\s2026/);
    await expect(cards.nth(1).locator(".market-board")).toHaveCount(0);
    await expect(cards.nth(1)).toContainText("No price: price is older than 10 days");
    const drawn = await panel(page).evaluate((d) => ({ plate: getComputedStyle(d).backgroundColor, cloth: getComputedStyle(d.querySelector(".market-head")!, "::before").backgroundImage }));
    expect(drawn.plate).toBe("rgb(246, 236, 214)");
    expect(drawn.cloth).toContain("repeating-linear-gradient");
  });
});

test.describe("on a phone", () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  test("S109-AC13: Plain view, keys and phone: find, follow and stop by touch, with nothing cut off @phone", async ({ page }) => {
    await marketTown(page);
    await page.goto("/?place=yard");
    await worldReady(page);
    await page.getByRole("button", { name: "Plain view" }).tap();
    const lookIn = page.getByRole("button", { name: "Look in: Marketplace" });
    await expect(lookIn).toBeVisible();
    await bigEnough([lookIn]);
    await lookIn.tap();
    await expect(panel(page).getByRole("heading", { name: "Marketplace" })).toBeFocused(); // no keyboard over the list
    await page.getByLabel(W.label).tap();
    await page.keyboard.type("pip");
    await page.getByRole("button", { name: W.find, exact: true }).tap();
    await page.getByRole("button", { name: `${W.follow}: Pip's Lemonade` }).tap();
    await expect(page.getByTestId("market-followed")).toContainText("Pip's Lemonade");
    await bigEnough([...(await panel(page).getByRole("button").all()), page.getByLabel(W.label)]);
    expect(await panel(page).evaluate((d) => d.scrollWidth <= d.clientWidth)).toBe(true);
    await page.getByRole("button", { name: `${W.stop}: Pip's Lemonade` }).tap();
    await expect(page.getByTestId("market-none")).toHaveText(W.none);
    await panel(page).getByRole("button", { name: W.walkOn }).tap();
    await expect(panel(page)).toHaveCount(0);
    await expect(lookIn).toBeFocused();
  });
});
