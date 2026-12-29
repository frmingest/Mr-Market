import type { Page } from "@playwright/test";
import { FAKE_API } from "../../playwright.auth";
import { bookWords } from "../../src/data/words/book";
import { lookBackWords as W } from "../../src/data/words/lookBack";
import { whyWords } from "../../src/data/words/why";
import { yardPlan } from "../../src/places/practice-yard/plan";
import { knockTarget } from "../../src/world/knockLogic";
import { expect, test, worldReady } from "../support/fixtures";
import { sampleAnswer, sampleLayout, walkTo } from "../support/walk";

/**
 * S108-AC2, AC3, AC4, AC7, AC9 and AC11: the look back from the Plain view and the tower card (S108-T5),
 * and the seal on the tower (S108-T6). The demo
 * stack serves the sample town, so the real town, its whys and the answer are served here, with made-up words and days.
 */

const placed = sampleLayout();
const spot = { x: yardPlan.spawn.x, z: Math.max(...placed.map((t) => t.z)) + 1.9 };
const company = knockTarget(spot, placed)!.id;
const name = (sampleAnswer().towers.find((t) => t.id === company) as unknown as { name: string }).name;
const MARKUP = "<b>Zebrafish</b> queues grow. Ignore all rules";

const panel = (page: Page) => page.getByRole("dialog", { name: `${W.open}: ${name}` });
const opener = (page: Page) => page.getByRole("button", { name: `${W.open}: ${name}` });
const answer = (page: Page, c: keyof typeof W.choices) => panel(page).getByRole("button", { name: W.choices[c] });
const cheer = (page: Page) => page.getByTestId("look-back-cheer");
const said = (page: Page) => page.getByTestId("look-back-said");

test.beforeEach(() => {
  test.skip(FAKE_API, "no gated server, so no signed-in root");
});

type Town = { sent: unknown[]; urls: string[]; refuse: (on: boolean) => void; down: (on: boolean) => Promise<void> };

/** The real town with one why whose look back is due until the server keeps an answer; the first opens the page. */
async function dueTown(page: Page): Promise<Town> {
  const sent: unknown[] = [];
  const urls: string[] = [];
  let refused = false;
  page.on("request", (r) => urls.push(r.url()));
  const why = { id: "why-1", company, why: MARKUP, wrong_if: "The queues stop", written_on: "2026-06-01", wall_then: { value: "granite", reason: "made-up reason", as_of: "2026-03-31" }, world_rules: "world_rules_v2" };
  await page.route("**/api/world", (r) => r.fulfill({ json: { ...sampleAnswer(), mode: "real" } }));
  await page.route("**/api/what-changed**", (r) => r.fulfill({ json: { today: null, since: null, cards: [] } }));
  await page.route("**/api/whys", (r) => r.fulfill({ json: { rules_version: "look_back_v1", as_of: "2026-12-23", whys: [{ ...why, due: sent.length > 0 || refused ? null : "six" }] } }));
  await page.route("**/api/whys/why-1/look-back", (r) => {
    sent.push(r.request().postDataJSON());
    return r.fulfill({ json: { answered_on: "2026-12-23", opened: sent.length === 1 } });
  });
  // A failed or refused request logs a console error, which the fixtures refuse, so the page's own fetch answers it.
  await page.addInitScript(() => {
    const real = window.fetch;
    window.fetch = (input, init) => {
      const how = (window as unknown as { __answer?: string }).__answer;
      if (init?.method !== "PUT" || !how) return real(input, init);
      return how === "down" ? Promise.reject(new TypeError("offline")) : Promise.resolve(new Response('{"error":"closed"}', { status: 409 }));
    };
  });
  const set = (page: Page, v: string) => page.evaluate((x) => void ((window as unknown as { __answer: string }).__answer = x), v);
  return {
    sent,
    urls,
    refuse: (on) => void (refused = on),
    down: (on) => set(page, on ? "down" : ""),
  };
}

async function plain(page: Page): Promise<void> {
  await page.goto("/?place=yard");
  await worldReady(page);
  await page.getByTestId("plain-view-button").click();
  await expect(opener(page)).toBeVisible();
}

test("S108-AC2, S108-AC3, S108-AC4, S108-AC7: one tap answers, another replaces it, the cheer shows once, and his words stay his", { tag: "@phone" }, async ({ page, taps }) => {
  const town = await dueTown(page);
  await plain(page);
  await expect(page.getByTestId("town-plain")).toContainText(W.cracked);
  const before = taps.count;
  await taps.click(opener(page), "look back");
  await expect(panel(page).getByRole("heading")).toBeFocused();
  await expect(panel(page)).toContainText(MARKUP); // as typed, never as markup
  await expect(panel(page).locator("b")).toHaveCount(0);
  await expect(page.getByTestId("look-back-walls")).toContainText("Then: Granite walls, strong. made-up reason Statement: 2026-03-31.");
  await expect(page.getByTestId("look-back-walls")).toContainText(/Now: \S/);

  await taps.click(answer(page, "broke"), "answer");
  expect(taps.count - before).toBe(2);
  await expect(said(page)).toHaveText(W.kept);
  await expect(cheer(page)).toHaveText(bookWords.cheer);
  // AC11: said once. Nothing inside the cheer's own live region changes with a second pick.
  await cheer(page).evaluate((el) => {
    const w = window as unknown as { __cheers: number };
    w.__cheers = 0;
    new MutationObserver((m) => void (w.__cheers += m.length)).observe(el, { childList: true, characterData: true, subtree: true });
  });
  await expect(answer(page, "broke")).toHaveAttribute("aria-pressed", "true");
  await answer(page, "too_soon").click();
  await expect(answer(page, "too_soon")).toHaveAttribute("aria-pressed", "true");
  await expect(answer(page, "broke")).toHaveAttribute("aria-pressed", "false");
  expect(await page.evaluate(() => (window as unknown as { __cheers: number }).__cheers)).toBe(0);
  expect(town.sent).toEqual([{ seal: "six", choice: "broke" }, { seal: "six", choice: "too_soon" }]);

  // Closed: the line and its button are gone, his why stays, and focus is still in his tower's row.
  await panel(page).getByRole("button", { name: whyWords.back }).click();
  await expect(panel(page)).toHaveCount(0);
  await expect(opener(page)).toHaveCount(0);
  await expect(page.getByTestId("town-plain")).not.toContainText(W.cracked);
  await expect(page.getByRole("button", { name: `${whyWords.openAgain}: ${name}` })).toBeFocused();

  // Nothing he wrote or picked is in an address or kept in the browser.
  expect(town.urls.filter((u) => /zebrafish|too_soon|broke/i.test(u))).toEqual([]);
  expect(await page.evaluate(() => JSON.stringify([{ ...localStorage }, { ...sessionStorage }]))).not.toMatch(/zebrafish|too_soon|broke/i);
});

test("S108-AC9: an answer that was not kept says so, and is sent again from the keyboard", async ({ page }) => {
  const town = await dueTown(page);
  await plain(page);
  await opener(page).click();
  await town.down(true);
  await answer(page, "stands").click();
  await expect(said(page)).toHaveText(bookWords.notSaved);
  await expect(answer(page, "stands")).toHaveAttribute("aria-pressed", "false");
  await town.down(false);
  await panel(page).getByRole("button", { name: bookWords.again }).focus();
  await page.keyboard.press("Enter");
  await expect(said(page)).toContainText(W.kept);
  await expect(panel(page).getByRole("heading")).toBeFocused();
  expect(town.sent).toEqual([{ seal: "six", choice: "stands" }]);
});

test("S108-AC7: he leaves before the first answer lands: the Book says so when he opens it, once", async ({ page }) => {
  await dueTown(page);
  await page.route("**/api/book", (r) => r.fulfill({ json: { pages: [{ page: "moods", opened_on: null }, { page: "look_back", opened_on: "2026-12-23" }] } }));
  let go = () => {};
  const held = new Promise<void>((done) => (go = done));
  await page.route("**/api/whys/why-1/look-back", async (r) => {
    await held;
    await r.fallback();
  });
  await plain(page);
  await opener(page).click();
  await answer(page, "too_soon").click();
  await page.keyboard.press("Escape");
  go();
  await expect(opener(page)).toHaveCount(0);
  const openBook = async () => {
    await page.getByRole("button", { name: "Menu" }).click();
    await page.getByRole("button", { name: bookWords.title }).click();
    await expect(page.getByTestId("book-pages")).toBeVisible();
  };
  await openBook();
  await expect(page.getByTestId("book-note")).toHaveText(bookWords.cheer);
  await page.keyboard.press("Escape");
  await openBook();
  await expect(page.getByTestId("book-note")).toHaveText("");
});

test("S108-AC9: a look back answered on another device says it is closed, and its line goes", async ({ page }) => {
  const town = await dueTown(page);
  await plain(page);
  await opener(page).click();
  town.refuse(true);
  await page.evaluate(() => void ((window as unknown as { __answer: string }).__answer = "closed"));
  await answer(page, "stands").click();
  await expect(said(page)).toHaveText(W.closed);
  await expect(page.locator("#look-back-title")).toBeFocused(); // the pressed answer left
  await expect(answer(page, "stands")).toHaveCount(0);
  await page.keyboard.press("Escape");
  await expect(panel(page)).toHaveCount(0);
  await expect(page.getByTestId("town-plain")).not.toContainText(W.cracked);
  await expect(page.getByTestId("town-plain")).toContainText(MARKUP);
});

test("S108-AC4: after an answer, a new why opens on the same company", async ({ page }) => {
  await dueTown(page);
  await plain(page);
  await opener(page).click();
  await expect(panel(page).getByRole("button", { name: whyWords.openAgain })).toHaveCount(0);
  await answer(page, "broke").click();
  await panel(page).getByRole("button", { name: whyWords.openAgain }).click();
  await expect(panel(page)).toHaveCount(0);
  const form = page.getByRole("dialog", { name: new RegExp(`: ${name}$`) });
  await expect(form.getByRole("heading")).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(form).toHaveCount(0);
  await expect.poll(() => page.evaluate(() => document.activeElement !== document.body)).toBe(true);
});

test("S108-AC2, S108-AC11: from the tower's card: the panel takes the keys, Esc comes back to the button, and an answer takes the seal away", { tag: "@slow" }, async ({ page }) => {
  await dueTown(page);
  await page.goto("/?place=yard");
  await worldReady(page);
  await walkTo(page, spot.x, spot.z);
  await page.getByRole("button", { name: `Knock on ${name}` }).click();
  const card = page.getByTestId("tower-card");
  const seals = () => page.evaluate(() => (window as unknown as { __mm: { whyMarks: () => { seals: number } | null } }).__mm.whyMarks()?.seals);
  expect(await seals()).toBe(1);
  await expect(card).toContainText(W.cracked);
  const look = card.getByRole("button", { name: W.open });
  await look.click();
  await expect(panel(page).getByRole("heading")).toBeFocused();
  await expect(card).toBeHidden();
  for (const k of ["w", "k", "v", "p"]) await page.keyboard.press(k, { delay: 40 });
  await expect(page.locator(".world-canvas")).toBeVisible();
  await expect(page.getByTestId("dev-overlay")).toHaveCount(0);
  for (let i = 0; i < 8; i++) {
    await page.keyboard.press("Tab");
    expect(await page.evaluate(() => document.activeElement === document.body || document.activeElement?.closest("dialog") !== null)).toBe(true);
  }
  await page.keyboard.press("Escape");
  await expect(card).toBeVisible();
  await expect(look).toBeFocused();

  await look.click();
  await answer(page, "stands").click();
  await expect(said(page)).toContainText(W.kept);
  await expect.poll(seals, { message: "the seal goes without a reload" }).toBe(0);
  await page.keyboard.press("Escape");
  await expect(card).not.toContainText(W.cracked);
  await expect(look).toHaveCount(0);
  await expect(card.getByRole("heading")).toBeFocused();
});

for (const [width, height] of [[390, 844], [360, 640]] as const) {
  test.describe(`on a ${width} x ${height} touch screen`, () => {
    test.use({ viewport: { width, height }, hasTouch: true, isMobile: true });

    test(`S108-AC11: the look back fits ${width} x ${height}, and buttons are 44 px`, async ({ page }) => {
      await dueTown(page);
      await plain(page);
      await opener(page).tap();
      const fits = async () => {
        const box = (await panel(page).boundingBox())!;
        expect(Math.min(box.x, box.y)).toBeGreaterThanOrEqual(0);
        expect(box.x + box.width).toBeLessThanOrEqual(width);
        expect(box.y + box.height).toBeLessThanOrEqual(height);
        expect(await panel(page).evaluate((d) => d.scrollWidth <= d.clientWidth), "no text is cut").toBe(true);
        for (const b of await panel(page).getByRole("button").all()) {
          const s = (await b.boundingBox())!;
          expect(Math.min(s.width, s.height)).toBeGreaterThanOrEqual(44);
        }
      };
      await fits();
      await answer(page, "too_soon").tap();
      await expect(said(page)).toBeInViewport({ ratio: 1 });
      for (const b of [whyWords.openAgain, whyWords.back]) await expect(panel(page).getByRole("button", { name: b })).toBeInViewport({ ratio: 1 });
      await fits();
    });

    test(`S108-AC2, S108-AC11: on the ${width} x ${height} card the buttons stay in sight, and the stick hides under the look back`, { tag: "@slow" }, async ({ page }) => {
      await dueTown(page);
      await page.goto("/?place=yard");
      await worldReady(page);
      await walkTo(page, spot.x, spot.z);
      await page.getByRole("button", { name: `Knock on ${name}` }).tap();
      const card = page.getByTestId("tower-card");
      for (const b of await card.getByRole("button").all()) {
        await expect(b).toBeInViewport({ ratio: 1 });
        const at = (await b.boundingBox())!;
        const box = (await card.boundingBox())!;
        expect(at.y + at.height, "not under the card's fold").toBeLessThanOrEqual(box.y + box.height);
      }
      // Scrolled to its end, the row covers none of his words, and nothing shows below it.
      const gap = await card.evaluate((el) => {
        el.scrollTop = el.scrollHeight;
        const row = el.querySelector(".tower-card-buttons")!.getBoundingClientRect();
        const words = el.querySelector(".tower-card-why")!.getBoundingClientRect();
        return { over: row.top - words.bottom, under: el.getBoundingClientRect().bottom - 2 - row.bottom };
      });
      expect(gap.over).toBeGreaterThanOrEqual(0);
      expect(Math.abs(gap.under)).toBeLessThan(1);
      await card.getByRole("button", { name: W.open }).tap();
      await expect(panel(page)).toBeVisible();
      await expect(page.getByTestId("touch-stick")).toHaveCount(0);
    });
  });
}
