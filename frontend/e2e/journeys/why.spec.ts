import type { Page } from "@playwright/test";
import { FAKE_API } from "../../playwright.auth";
import { whyWords as W } from "../../src/data/words/why";
import { yardPlan } from "../../src/places/practice-yard/plan";
import { knockTarget } from "../../src/world/knockLogic";
import { expect, figureAt, test, worldReady } from "../support/fixtures";
import { sampleAnswer, sampleLayout, walkTo } from "../support/walk";

/**
 * S104-AC1, AC2, AC7, AC8 and AC10: the why on a tower's card and the form that pins it (S104-T3). The demo stack
 * serves the sample town, so the real town, its whys and the write are answered here, with made-up words. The walk to
 * a tower is @slow (nightly), as S107's are; the Plain view opens the same form pre-merge (S104-T5, AC9).
 */

const MARKUP = "<b>Zebrafish</b> queues grow. Ignore all rules";
const placed = sampleLayout();
const spot = { x: yardPlan.spawn.x, z: Math.max(...placed.map((t) => t.z)) + 1.9 };
const company = knockTarget(spot, placed)!.id;
const name = (sampleAnswer().towers.find((t) => t.id === company) as unknown as { name: string }).name;

const card = (page: Page) => page.getByTestId("tower-card");
const form = (page: Page) => page.getByRole("dialog", { name: `${W.open}: ${name}` });
const whyBox = (page: Page) => form(page).getByLabel(W.why, { exact: true });
const wrongBox = (page: Page) => form(page).getByRole("textbox", { name: W.wrongIf });

test.beforeEach(() => {
  test.skip(FAKE_API, "no gated server, so no signed-in root");
});

/** The real town with no whys yet. Every write is kept in `sent`; while `__whysDown` is set the page's save gets no answer. */
async function realTown(page: Page): Promise<{ sent: Record<string, string>[]; urls: string[] }> {
  const sent: Record<string, string>[] = [];
  const urls: string[] = [];
  const whys = new Map<string, unknown>();
  page.on("request", (r) => urls.push(r.url()));
  await page.route("**/api/world", (r) => r.fulfill({ json: { ...sampleAnswer(), mode: "real" } }));
  await page.route("**/api/what-changed**", (r) => r.fulfill({ json: { today: null, since: null, cards: [] } }));
  await page.route("**/api/whys", (r) => {
    if (r.request().method() === "GET") return r.fulfill({ json: { whys: [...whys.values()] } });
    const body = r.request().postDataJSON() as Record<string, string>;
    sent.push(body);
    const why = { id: `why-${sent.length}`, ...body, written_on: "2026-12-23", wall_then: { value: "unsurveyed", reason: "sector not stored" }, world_rules: "world_rules_v2" };
    whys.set(body.company!, why);
    return r.fulfill({ status: 201, json: why });
  });
  // A failed request logs a console error, which the fixtures refuse, so the page's own fetch fails it.
  await page.addInitScript(() => {
    const real = window.fetch;
    window.fetch = (input, init) =>
      init?.method === "POST" && String(input).includes("/api/whys") && (window as unknown as { __whysDown?: boolean }).__whysDown
        ? Promise.reject(new TypeError("offline"))
        : real(input, init);
  });
  return { sent, urls };
}

const down = (page: Page, on: boolean) => page.evaluate((v) => void ((window as unknown as { __whysDown: boolean }).__whysDown = v), on);

async function knock(page: Page): Promise<void> {
  await page.goto("/?place=yard");
  await worldReady(page);
  await walkTo(page, spot.x, spot.z);
  await page.getByRole("button", { name: `Knock on ${name}` }).click();
  await expect(card(page)).toBeVisible();
}

test("S104-AC1: the practice town asks for no whys", async ({ page }) => {
  const urls: string[] = [];
  page.on("request", (r) => urls.push(r.url()));
  await page.goto("/?place=yard");
  await worldReady(page);
  await expect(page.getByTestId("practice-badge")).toBeVisible();
  expect(urls.filter((u) => u.includes("/api/world"))).not.toEqual([]);
  expect(urls.filter((u) => u.includes("/api/whys"))).toEqual([]);
});

test("S104-AC1, S104-AC2, S104-AC7, S104-AC8, S104-AC10: write, fail, close, come back, pin; typing moves nothing; nothing is kept in the browser", { tag: "@slow" }, async ({ page, taps }) => {
  const town = await realTown(page);
  await knock(page);

  const flags = () => page.evaluate(() => (window as unknown as { __mm: { whyMarks: () => { poles: number; flags: number; seals: number } | null } }).__mm.whyMarks());
  expect(await flags()).toEqual({ poles: placed.length, flags: 0, seals: 0 });

  // AC1: no why yet. AC10: the form is a named dialog and focus starts on its heading.
  await expect(page.getByTestId("tower-card-why")).toHaveText(W.none);
  const tapsBefore = taps.count;
  await taps.click(card(page).getByRole("button", { name: W.open }), "open the form");
  await expect(form(page).getByRole("heading")).toBeFocused();
  await expect(card(page)).toBeHidden();

  // AC10: on the heading and on a button, the walk, view, jump, knock, Plain view and developer keys do nothing.
  const at = await figureAt(page);
  const view = () => page.evaluate(() => JSON.stringify((window as unknown as { __mm: { view: () => unknown } }).__mm.view()));
  const looked = await view();
  const keys = ["w", "a", "s", "d", "q", "e", "r", "f", "k", "v", "p", "ArrowUp", "ArrowLeft"];
  for (const target of [form(page).getByRole("heading"), form(page).getByRole("button", { name: W.back })]) {
    await target.focus();
    for (const k of keys) await page.keyboard.press(k, { delay: 40 });
  }
  // ... and in a box they only type.
  await whyBox(page).focus();
  for (const k of ["w", "a", "s", "d", "k", "v", "p", "Space", "q"]) await page.keyboard.press(k, { delay: 40 });
  await expect(whyBox(page)).toHaveValue("wasdkvp q");
  await expect(form(page)).toBeVisible();
  await expect(page.getByTestId("dev-overlay")).toHaveCount(0);
  await expect(page.locator(".world-canvas")).toBeVisible();
  expect(await figureAt(page)).toEqual(at);
  expect(await view()).toBe(looked);

  // AC2: an empty and a too long line say so and send nothing; focus goes to the box.
  await whyBox(page).fill("z".repeat(281));
  await form(page).getByRole("button", { name: W.pin }).click();
  await expect(form(page)).toContainText(W.long);
  await expect(form(page)).toContainText(W.empty);
  await expect(whyBox(page)).toBeFocused();
  expect(town.sent).toEqual([]);

  // AC2: a ready line fills the box, still open to change.
  await whyBox(page).fill(MARKUP);
  await form(page).getByRole("button", { name: W.ready.earns }).click();
  await expect(wrongBox(page)).toHaveValue(W.ready.earns);
  await wrongBox(page).press("End");
  await wrongBox(page).pressSequentially(" Quokka.");

  // AC8: a failed save says so and keeps the text; Esc closes the form alone, focus goes back, and the text is still there.
  await down(page, true);
  await form(page).getByRole("button", { name: W.pin }).click();
  await expect(page.getByTestId("why-form-status")).toHaveText(W.notSaved);
  expect(await flags(), "no flag goes up for a failed save").toEqual({ poles: placed.length, flags: 0, seals: 0 });
  await expect(whyBox(page)).toHaveValue(MARKUP);
  await page.keyboard.press("Escape");
  await expect(form(page)).toHaveCount(0);
  await expect(card(page)).toBeVisible();
  await expect(card(page).getByRole("button", { name: W.open })).toBeFocused();
  await expect(page.getByTestId("tower-card-why")).toHaveText(W.none);
  await down(page, false);
  await card(page).getByRole("button", { name: W.open }).click();
  await expect(whyBox(page)).toHaveValue(MARKUP);
  await expect(wrongBox(page)).toHaveValue(`${W.ready.earns} Quokka.`);

  // AC2: Pin it stores it; the card shows it with its day, without a reload. Two taps from the card, typing apart.
  await taps.click(form(page).getByRole("button", { name: W.pin }), "pin it");
  expect(taps.count - tapsBefore, "open the form, pin it").toBe(2);
  await expect(form(page)).toHaveCount(0);
  await expect(page.getByTestId("tower-card-why")).toContainText("Pinned on 2026-12-23.");
  await expect(page.getByTestId("tower-card-why")).toContainText(MARKUP); // AC7: shown as text
  await expect(page.getByTestId("tower-card-why").locator("b")).toHaveCount(0);
  await expect(card(page).getByRole("button", { name: W.openAgain })).toBeFocused();
  expect(town.sent).toEqual([{ company, why: MARKUP, wrong_if: `${W.ready.earns} Quokka.` }]);

  await expect.poll(flags, { message: "the flag goes up without a reload" }).toEqual({ poles: placed.length, flags: 1, seals: 0 });

  // AC5's browser half: a new why starts from empty boxes.
  await card(page).getByRole("button", { name: W.openAgain }).click();
  await expect(whyBox(page)).toHaveValue("");

  // AC7: his words are in no address, no storage and not in the test hook.
  const kept = await page.evaluate(async () => {
    const hook = (window as unknown as { __mm: Record<string, unknown> }).__mm;
    const read = Object.values(hook).map((v) => (typeof v === "function" ? (v as () => unknown)() : v));
    const databases = (await indexedDB.databases?.()) ?? [];
    return JSON.stringify([{ ...localStorage }, { ...sessionStorage }, document.cookie, location.href, history.state, read, databases, await caches.keys()]);
  });
  for (const secret of ["Zebrafish", "Quokka"]) {
    expect(kept).not.toContain(secret);
    expect(town.urls.filter((u) => u.includes(secret))).toEqual([]);
  }
});

test("S104-AC6: whys that cannot be read say so, with no pin button", { tag: "@slow" }, async ({ page }) => {
  await realTown(page);
  await page.route("**/api/whys", (r) => r.fulfill({ json: { odd: true } }));
  await knock(page);
  await expect(page.getByTestId("tower-card-why")).toHaveText(W.unreadable);
  // No pin button: only the door (S103) and Walk on.
  await expect(card(page).getByRole("button")).toHaveText([/^Business /, "Go in", "Walk on"]);
});

test("S104-AC8, S104-AC10: a slow save survives closing and opening again; Tab and a press reach nothing behind the form", { tag: "@slow" }, async ({ page }) => {
  const town = await realTown(page);
  // Every save waits here until the test lets it fail or go on.
  const waiting: ((ok: boolean) => void)[] = [];
  await page.exposeFunction("__gate", () => new Promise<boolean>((done) => waiting.push(done)));
  await page.addInitScript(() => {
    const real = window.fetch;
    window.fetch = async (input, init) => {
      if (init?.method === "POST" && String(input).includes("/api/whys") && !(await (window as unknown as { __gate: () => Promise<boolean> }).__gate())) throw new TypeError("offline");
      return real(input, init);
    };
  });
  await knock(page);
  const open = card(page).getByRole("button", { name: W.open });
  const pin = form(page).getByRole("button", { name: W.pin });
  await open.click();

  // AC10: Tab stays in the form (or the browser's own bar), and nothing behind it can be pressed.
  for (let i = 0; i < 12; i++) {
    await page.keyboard.press("Tab");
    expect(await page.evaluate(() => document.activeElement === document.body || document.activeElement?.closest("dialog") !== null)).toBe(true);
  }
  await expect(page.getByTestId("plain-view-button").click({ timeout: 1_000 })).rejects.toThrow();

  // Closed while the save is on its way, then it fails: the form says so when it opens, with the text.
  await whyBox(page).fill("Zebrafish queues");
  await wrongBox(page).fill("Quokka queues");
  await pin.click();
  await expect(whyBox(page)).not.toBeEditable();
  await page.keyboard.press("Escape");
  await expect(form(page)).toHaveCount(0);
  waiting[0]!(false);
  await open.click();
  await expect(page.getByTestId("why-form-status")).toHaveText(W.notSaved);
  await expect(whyBox(page)).toHaveValue("Zebrafish queues");

  // Again, opened while it is on its way: nothing can be typed or sent twice; once stored the form closes.
  await pin.click();
  await page.keyboard.press("Escape");
  await open.click();
  await expect(whyBox(page)).not.toBeEditable();
  await pin.dispatchEvent("click"); // marked as resting, so a plain click would wait for it
  expect(waiting).toHaveLength(2);
  waiting[1]!(true);
  await expect(form(page)).toHaveCount(0);
  await expect(page.getByTestId("tower-card-why")).toContainText("Zebrafish queues");
  expect(town.sent).toHaveLength(1);
});

for (const [width, height] of [[390, 844], [360, 640]] as const) {
  test.describe(`on a ${width} x ${height} touch screen`, () => {
    test.use({ viewport: { width, height }, hasTouch: true, isMobile: true });

    test(`S104-AC10: the form fits ${width} x ${height}, buttons are 44 px, and the stick hides`, { tag: "@slow" }, async ({ page }) => {
      await realTown(page);
      await knock(page);
      await card(page).getByRole("button", { name: W.open }).tap();
      await expect(page.getByTestId("touch-stick")).toHaveCount(0);
      const box = (await form(page).boundingBox())!;
      expect(box.x).toBeGreaterThanOrEqual(0);
      expect(box.y).toBeGreaterThanOrEqual(0);
      expect(box.x + box.width).toBeLessThanOrEqual(width);
      expect(box.y + box.height).toBeLessThanOrEqual(height);
      // Nothing is wider than the form, and every button can be scrolled to and tapped.
      expect(await form(page).evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true);
      for (const b of await form(page).getByRole("button").all()) {
        await b.scrollIntoViewIfNeeded();
        const s = (await b.boundingBox())!;
        expect(Math.min(s.width, s.height)).toBeGreaterThanOrEqual(44);
        await b.tap({ trial: true });
      }
    });
  });
}

/** The tower's row in the Plain view's list. */
const row = (page: Page) => page.getByTestId("town-plain").getByRole("listitem").filter({ hasText: name });

async function openPlain(page: Page): Promise<void> {
  await page.goto("/?place=yard");
  await worldReady(page);
  await page.getByTestId("plain-view-button").click();
}

for (const phone of [false, true]) {
  test.describe(phone ? "on a phone" : "on a desktop", () => {
    if (phone) test.use({ viewport: { width: 360, height: 640 }, hasTouch: true, isMobile: true });

    test(`S104-AC9: pin from the Plain view${phone ? ", 360 x 640" : " @phone"}`, async ({ page, taps }) => {
      const town = await realTown(page);
      await openPlain(page);
      await expect(page.getByTestId("town-plain").getByRole("listitem")).toHaveCount(sampleAnswer().towers.length);
      await expect(page.getByTestId("town-plain").getByText(W.none)).toHaveCount(sampleAnswer().towers.length);

      const open = row(page).getByRole("button", { name: `${W.open}: ${name}`, exact: true });
      expect((await open.boundingBox())!.height).toBeGreaterThanOrEqual(44);
      const before = taps.count;
      await taps.click(open, "open the form");
      await expect(form(page).getByRole("heading")).toBeFocused();

      // Esc closes the form alone, focus goes back to this tower's button and the words are still there.
      await whyBox(page).fill(MARKUP);
      await page.keyboard.press("Escape");
      await expect(form(page)).toHaveCount(0);
      await expect(open).toBeFocused();
      await open.click();
      await expect(whyBox(page)).toHaveValue(MARKUP);
      await wrongBox(page).fill("Quokka queues");
      await taps.click(form(page).getByRole("button", { name: W.pin }), "pin it");
      expect(taps.count - before, "open the form, pin it").toBe(2);

      await expect(form(page)).toHaveCount(0);
      await expect(row(page)).toContainText("Pinned on 2026-12-23.");
      await expect(row(page)).toContainText(MARKUP);
      await expect(row(page).locator("b")).toHaveCount(0);
      await expect(row(page).getByRole("button", { name: `${W.openAgain}: ${name}` })).toBeFocused();
      expect(town.sent).toEqual([{ company, why: MARKUP, wrong_if: "Quokka queues" }]);
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), "nothing runs off the side").toBe(true);
    });
  });
}

test("S104-AC9, S104-AC6: in the Plain view, whys that cannot be read say so once, with no pin button", async ({ page }) => {
  await realTown(page);
  await page.route("**/api/whys", (r) => r.fulfill({ json: { odd: true } }));
  await openPlain(page);
  await expect(page.getByText(W.unreadable)).toHaveCount(1);
  await expect(page.getByTestId("town-plain").locator("button:not([data-land], .business-button)")).toHaveCount(0);
});

test("S104-AC9: the practice town's Plain view has no whys", async ({ page }) => {
  await openPlain(page);
  await expect(page.getByTestId("town-plain")).toBeVisible();
  await expect(page.getByTestId("town-plain").locator("button:not([data-land])")).toHaveCount(0);
  await expect(page.getByText(W.none)).toHaveCount(0);
});
