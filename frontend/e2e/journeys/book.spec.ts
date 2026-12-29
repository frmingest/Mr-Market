import type { Page } from "@playwright/test";
import { FAKE_API } from "../../playwright.auth";
import { bookWords as W } from "../../src/data/words/book";
import { yourDataWords } from "../../src/data/words/yourData";
import { yardWords } from "../../src/places/practice-yard/words";
import { expect, figureAt, test, worldReady } from "../support/fixtures";
import { yardPlan } from "../../src/places/practice-yard/plan";
import { sampleAnswer, sampleLayout, walkTo } from "../support/walk";

/**
 * S108-AC5, AC9 and AC11, the Book's half (S108-T3). The demo stack serves the sample town, so the real town and its
 * Book are answered here. The days are made up. S108-AC6, AC8, AC9 and AC10: the four days in the Book (S108-T4).
 */

type Days = { moods: string | null; look_back: string | null };
const CLOSED: Days = { moods: null, look_back: null };
const OPEN: Days = { moods: "2026-12-23", look_back: "2027-06-23" };

const book = (page: Page) => page.getByTestId("book");
const menu = (page: Page) => page.getByRole("button", { name: "Menu" });
const item = (page: Page) => page.getByRole("button", { name: W.title });

test.beforeEach(() => {
  test.skip(FAKE_API, "no gated server, so no signed-in root");
});

/** The real town with a Book. What `now()` gives is what the next read answers. */
async function realTown(page: Page, now: () => unknown): Promise<void> {
  await page.route("**/api/world", (r) => r.fulfill({ json: { ...sampleAnswer(), mode: "real" } }));
  await page.route("**/api/book", (r) => r.fulfill({ json: now() }));
}
const answer = (d: Days) => ({ pages: [{ page: "moods", opened_on: d.moods }, { page: "look_back", opened_on: d.look_back }] });

test("S108-AC5: the Book is two taps away, and each closed page says how it opens", { tag: "@phone" }, async ({ page, taps }) => {
  await realTown(page, () => answer(CLOSED));
  await taps.coldLoad("/?place=yard");
  await taps.click(menu(page), "menu");
  await taps.click(item(page), "the Book");
  await expect(page.getByRole("dialog", { name: W.title })).toBeVisible();
  await taps.expectAtMost(2, "open the Book");
  const pages = page.getByTestId("book-pages").getByRole("listitem");
  await expect(pages).toHaveCount(2);
  await expect(pages.nth(0)).toContainText(W.moods.title);
  await expect(pages.nth(0)).toContainText(W.moods.how);
  await expect(pages.nth(1)).toContainText(W.lookBack.title);
  await expect(pages.nth(1)).toContainText(W.lookBack.how);
  await expect(pages.getByRole("button"), "a closed page cannot be turned to").toHaveText([yardWords.fourDays.open]);
});

test("S108-AC5: the Menu holds the Book beside \"Your data\", and each opens and closes in turn", { tag: "@phone" }, async ({ page }) => {
  await realTown(page, () => answer(CLOSED));
  await page.goto("/?place=yard");
  await worldReady(page);
  const data = page.getByRole("dialog", { name: yourDataWords.title });
  await menu(page).click();
  await page.getByRole("button", { name: yourDataWords.title }).click();
  await expect(data).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(data).toHaveCount(0);
  await item(page).click(); // the Menu is still open under it
  await expect(page.getByRole("dialog", { name: W.title })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(book(page)).toHaveCount(0);
  await expect(menu(page)).toBeFocused();
  await menu(page).click();
  await page.getByRole("button", { name: yourDataWords.title }).click();
  await expect(data).toBeVisible();
});

test("S108-AC5: an open page shows its lesson and its day, one page at a time; read again at each opening", async ({ page }) => {
  let days = CLOSED;
  await realTown(page, () => answer(days));
  await page.goto("/?place=yard");
  await worldReady(page);
  await page.getByTestId("plain-view-button").click(); // the same Menu over the Plain view
  await menu(page).click();
  await item(page).click();
  await expect(page.getByTestId("book-pages")).toContainText(W.moods.how);
  await book(page).getByRole("button", { name: W.back }).click();
  await expect(book(page)).toHaveCount(0);

  days = OPEN; // another device opened both
  await menu(page).click();
  await item(page).click();
  const moods = book(page).getByRole("button", { name: W.moods.title });
  await moods.click();
  await expect(book(page).getByRole("heading", { name: W.moods.title })).toBeFocused();
  for (const l of yardWords.fourDays.lessons) await expect(page.getByTestId("book-page")).toContainText(l);
  await expect(page.getByTestId("book-page")).toContainText("Opened on 2026-12-23.");
  await expect(book(page)).not.toContainText(W.lookBack.title);
  await book(page).getByRole("button", { name: W.back }).click();
  await expect(moods).toBeFocused();
  await book(page).getByRole("button", { name: W.lookBack.title }).click();
  await expect(page.getByTestId("book-page")).toContainText(W.lookBack.lesson);
  await expect(page.getByTestId("book-page")).toContainText("Opened on 2027-06-23.");
});

test("S108-AC5: with WebGL off the Book is still two taps away", async ({ page }) => {
  await page.addInitScript(() => {
    const real = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, kind: string, ...rest: unknown[]) {
      if (/webgl/i.test(kind)) return null;
      return (real as (k: string, ...r: unknown[]) => RenderingContext | null).call(this, kind, ...rest);
    } as typeof real;
  });
  await realTown(page, () => answer(CLOSED));
  await page.goto("/?place=yard");
  await expect(page.getByTestId("town-plain")).toBeVisible();
  await expect(page.locator("canvas")).toHaveCount(0);
  await menu(page).click();
  await item(page).click();
  await expect(page.getByTestId("book-pages")).toBeVisible();
});

test("S108-AC5: no Book in the practice town, and none is asked for", async ({ page }) => {
  const urls: string[] = [];
  page.on("request", (r) => urls.push(r.url()));
  await page.goto("/?place=yard");
  await worldReady(page);
  await expect(page.getByTestId("practice-badge")).toBeVisible();
  await expect(menu(page)).toHaveCount(0);
  expect(urls.filter((u) => u.includes("/api/book"))).toEqual([]);
});

test("S108-AC9: a failed read lists no page; opened again, it is read again", async ({ page }) => {
  let body: unknown = { odd: true };
  await realTown(page, () => body);
  await page.goto("/?place=yard");
  await worldReady(page);
  await menu(page).click();
  await item(page).click();
  await expect(page.getByTestId("book-line")).toHaveText(W.unreadable);
  await expect(page.getByTestId("book-pages")).toHaveCount(0);
  await expect(book(page)).not.toContainText(W.moods.title);
  await page.keyboard.press("Escape");
  body = answer(OPEN);
  await menu(page).click();
  await item(page).click();
  await expect(book(page).getByRole("button", { name: W.moods.title })).toBeVisible();
});

test("S108-AC11: a named dialog: focus on its heading, Tab stays in, no key acts behind it, Esc closes it and focus goes back to Menu", async ({ page }) => {
  await realTown(page, () => answer(OPEN));
  await page.goto("/?place=yard");
  await worldReady(page);
  await menu(page).focus();
  await page.keyboard.press("Enter");
  await item(page).focus();
  await page.keyboard.press("Enter");
  await expect(book(page).getByRole("heading", { name: W.title })).toBeFocused();

  const at = await figureAt(page);
  for (const k of ["w", "a", "k", "v", "p", "ArrowUp"]) await page.keyboard.press(k, { delay: 40 });
  await expect(page.locator(".world-canvas")).toBeVisible();
  await expect(page.getByTestId("dev-overlay")).toHaveCount(0);
  expect(await figureAt(page)).toEqual(at);
  for (let i = 0; i < 8; i++) {
    await page.keyboard.press("Tab");
    expect(await page.evaluate(() => document.activeElement === document.body || document.activeElement?.closest("dialog") !== null)).toBe(true);
  }
  await page.keyboard.press("Escape");
  await expect(book(page)).toHaveCount(0);
  await expect(menu(page)).toBeFocused();
  await expect(menu(page)).toHaveAttribute("aria-expanded", "false");
});

const D = yardWords.fourDays;
const panel = (page: Page) => page.getByRole("dialog", { name: D.title });
const watch = (page: Page) => book(page).getByRole("button", { name: D.open });
const note = (page: Page) => page.getByTestId("book-note");
const RIGHT = [D.answers.price, D.answers.owes, D.answers.made, D.answers.price];

/** Answers the four days and stays on Thursday's result. */
async function play(page: Page, picks: readonly string[]): Promise<void> {
  for (const [i, pick] of picks.entries()) {
    await panel(page).getByRole("button", { name: pick, exact: true }).click();
    if (i < picks.length - 1) await panel(page).getByRole("button", { name: D.nextDay }).click();
  }
}

/** The real town whose server opens the moods page. Writes are kept in `sent`; while `down` is set, a save gets no answer. */
async function bookTown(page: Page): Promise<{ sent: (string | null)[]; urls: string[]; down: (on: boolean) => Promise<void>; odd: (on: boolean) => void }> {
  const sent: (string | null)[] = [];
  const urls: string[] = [];
  let moods: string | null = null;
  let odd = false;
  await realTown(page, () => (odd ? { odd } : answer({ moods, look_back: null })));
  page.on("request", (r) => urls.push(`${r.method()} ${r.url()} ${r.postData() ?? ""}`));
  await page.route("**/api/book/moods", (r) => {
    sent.push(r.request().postData());
    const first = moods === null;
    moods ??= "2026-12-23";
    return r.fulfill({ json: { opened_on: moods, opened: first } });
  });
  // A failed request logs a console error, which the fixtures refuse, so the page's own fetch fails it.
  await page.addInitScript(() => {
    const real = window.fetch;
    window.fetch = (input, init) =>
      init?.method === "PUT" && (window as unknown as { __down?: boolean }).__down ? Promise.reject(new TypeError("offline")) : real(input, init);
  });
  return { sent, urls, odd: (on) => void (odd = on), down: (on) => page.evaluate((v) => void ((window as unknown as { __down: boolean }).__down = v), on) };
}

async function openBook(page: Page): Promise<void> {
  await menu(page).click();
  await item(page).click();
  await expect(page.getByTestId("book-pages")).toBeVisible();
}

test("S108-AC6, S108-AC8, S108-AC10: a miss opens nothing, a clean run opens the page with one cheer, and no answer is sent", { tag: "@phone" }, async ({ page }) => {
  const town = await bookTown(page);
  await page.goto("/?place=yard");
  await worldReady(page);
  await page.getByTestId("plain-view-button").click(); // no 3D behind it, so many presses stay quick on software GL
  await openBook(page);
  await watch(page).click();
  await expect(panel(page)).toBeVisible();
  await expect(page.getByTestId("practice-badge")).toBeVisible();
  await expect(page.getByTestId("four-days-day")).toBeFocused();

  // A miss on Thursday: nothing opens, and Esc closes the four days alone.
  await play(page, [...RIGHT.slice(0, 3), D.answers.made]);
  await expect(page.getByTestId("four-days-result")).toHaveText(/^Missed: /);
  await expect(note(page)).toHaveText("");
  await page.keyboard.press("Escape");
  await expect(panel(page)).toHaveCount(0);
  await expect(book(page)).toBeVisible();
  await expect(watch(page)).toBeFocused();
  await expect(page.getByTestId("practice-badge")).toHaveCount(0);
  await expect(page.getByTestId("book-pages")).toContainText(W.moods.how);
  expect(town.sent).toEqual([]);

  // Again from Monday, all four right: the cheer shows under Thursday's result and stays through the lessons.
  await watch(page).click();
  await expect(page.getByTestId("four-days-day")).toHaveText(D.days.monday);
  await play(page, RIGHT);
  await expect(note(page)).toHaveText(W.cheer);
  await panel(page).getByRole("button", { name: D.toLessons }).click();
  await expect(page.getByTestId("four-days-lessons")).toBeVisible();
  await expect(page.getByText(W.cheer)).toHaveCount(1);
  await panel(page).getByRole("button", { name: W.back }).click();
  const moods = book(page).getByRole("button", { name: W.moods.title });
  await expect(moods).toBeFocused();
  await expect(note(page)).toHaveText("");

  // AC8: a second clean run cheers no more, and the day stays.
  await moods.click();
  await expect(page.getByTestId("book-page")).toContainText("Opened on 2026-12-23.");
  await watch(page).click();
  await play(page, RIGHT);
  await expect(page.getByTestId("four-days-result")).toHaveText(/^Caught it: /);
  await expect(note(page)).toHaveText("");
  await page.keyboard.press("Escape");
  await expect(watch(page)).toBeFocused();

  // AC10: one write, with no body, and no pick in any request.
  expect(town.sent).toEqual([null]);
  expect(town.urls.filter((u) => !u.startsWith("GET"))).toEqual([expect.stringMatching(/^PUT .*\/api\/book\/moods $/)]);
});

test("S108-AC9: a page that was not saved says so, stays closed, and can be tried again", async ({ page }) => {
  const town = await bookTown(page);
  await page.goto("/?place=yard");
  await worldReady(page);
  await page.getByTestId("plain-view-button").click(); // no 3D behind it, so many presses stay quick on software GL
  await openBook(page);
  await watch(page).click();
  await town.down(true);
  await play(page, RIGHT);
  await expect(note(page)).toHaveText(W.notSaved);
  await expect(page.getByText(W.cheer)).toHaveCount(0);

  // Back in the Book it still says so, and the page is still closed; closing the Book loses nothing.
  await page.keyboard.press("Escape");
  await expect(note(page)).toHaveText(W.notSaved);
  await expect(page.getByTestId("book-pages")).toContainText(W.moods.how);
  await page.keyboard.press("Escape");
  await expect(book(page)).toHaveCount(0);
  // The Book itself cannot be read now: trying again still sends.
  town.odd(true);
  await menu(page).click();
  await item(page).click();
  await expect(page.getByTestId("book-line")).toHaveText(W.unreadable);
  await expect(note(page)).toHaveText(W.notSaved);
  await town.down(false);
  await book(page).getByRole("button", { name: W.again }).click();
  await expect(note(page)).toHaveText(W.cheer);
  await expect(note(page)).toBeFocused();
  await page.keyboard.press("Escape");
  town.odd(false);
  await openBook(page);
  await expect(note(page)).toHaveText("");
  await expect(book(page).getByRole("button", { name: W.moods.title })).toBeVisible();
  expect(town.sent).toEqual([null]);
});

test("S108-AC8, S108-AC9: a save slower than the player: closed, opened again and read, the page is open and the cheer shows once", async ({ page }) => {
  await bookTown(page);
  let go = () => {};
  const held = new Promise<void>((done) => (go = done));
  await page.route("**/api/book/moods", async (r) => {
    await held;
    await r.fulfill({ json: { opened_on: "2026-12-23", opened: true } });
  });
  await page.goto("/?place=yard");
  await worldReady(page);
  await page.getByTestId("plain-view-button").click();
  await openBook(page);
  await watch(page).click();
  await play(page, RIGHT);
  await page.keyboard.press("Escape");
  await expect(watch(page)).toBeFocused();
  go(); // it lands while the closed page's button has focus
  const moods = book(page).getByRole("button", { name: W.moods.title });
  await expect(moods).toBeFocused();
  await expect(note(page)).toHaveText(W.cheer);
  // The server's next read here still says closed, as an older answer would: the page stays open.
  await page.keyboard.press("Escape");
  await openBook(page);
  await expect(moods).toBeVisible();
  await expect(note(page)).toHaveText("");
});

test("S108-AC11: beside a tower, K does not knock behind the open Book", { tag: "@slow" }, async ({ page }) => {
  await realTown(page, () => answer(OPEN));
  await page.goto("/?place=yard");
  await worldReady(page);
  await walkTo(page, yardPlan.spawn.x, Math.max(...sampleLayout().map((t) => t.z)) + 1.9);
  await expect(page.getByRole("button", { name: /^Knock on/ })).toBeVisible();
  await menu(page).click();
  await item(page).click();
  await page.keyboard.press("k");
  await page.keyboard.press("Escape");
  await expect(book(page)).toHaveCount(0);
  await expect(page.getByTestId("tower-card")).toHaveCount(0);
  await page.keyboard.press("k"); // the same key knocks once the Book is closed
  await expect(page.getByTestId("tower-card")).toBeVisible();
});

for (const [width, height] of [[390, 844], [360, 640]] as const) {
  test.describe(`on a ${width} x ${height} touch screen`, () => {
    test.use({ viewport: { width, height }, hasTouch: true, isMobile: true });

    test(`S108-AC11: the Book fits ${width} x ${height}, buttons are 44 px, and the stick hides`, async ({ page }) => {
      await realTown(page, () => answer(OPEN));
      await page.goto("/?place=yard");
      await worldReady(page);
      await expect(page.getByTestId("touch-stick")).toBeVisible();
      await menu(page).tap();
      await item(page).tap();
      await expect(page.getByTestId("touch-stick")).toHaveCount(0);
      const fits = async () => {
        const box = (await book(page).boundingBox())!;
        expect(box.x).toBeGreaterThanOrEqual(0);
        expect(box.y).toBeGreaterThanOrEqual(0);
        expect(box.x + box.width).toBeLessThanOrEqual(width);
        expect(box.y + box.height).toBeLessThanOrEqual(height);
        expect(await book(page).evaluate((d) => d.scrollWidth <= d.clientWidth), "no text is cut").toBe(true);
        for (const b of await book(page).getByRole("button").all()) {
          const s = (await b.boundingBox())!;
          expect(Math.min(s.width, s.height)).toBeGreaterThanOrEqual(44);
        }
      };
      await fits();
      await book(page).getByRole("button", { name: W.moods.title }).tap();
      await expect(page.getByTestId("book-page")).toBeVisible();
      await fits();
      await watch(page).tap();
      await expect(panel(page)).toBeVisible();
      await fits();
    });

    test(`S108-AC5: the Menu covers no heading in the Plain view, ${width} x ${height}`, async ({ page }) => {
      await realTown(page, () => answer(CLOSED));
      await page.goto("/?place=yard");
      await worldReady(page);
      await page.getByTestId("plain-view-button").tap();
      const m = (await menu(page).boundingBox())!;
      const h = (await page.getByRole("heading", { name: yardWords.name }).boundingBox())!;
      expect(h.y).toBeGreaterThanOrEqual(m.y + m.height);
    });
  });
}
