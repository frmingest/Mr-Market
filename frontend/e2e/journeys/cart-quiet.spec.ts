import { readFileSync } from "node:fs";
import type { Page, Request } from "@playwright/test";
import { FAKE_API } from "../../playwright.auth";
import { cartLook, drawStats, expect, test, worldReady } from "../support/fixtures";

/**
 * S101-AC12, AC13, AC15, AC18, AC22, AC25 and AC26: Mr Market stays quiet. He sends nothing, stores nothing, opens
 * nothing by himself, never moves on his own, shows no price change, and on a failed answer leaves only a mist patch
 * and one line. Each test serves the sample town, cut down where it needs one look (S101 plan decision 11).
 */

const sample = JSON.parse(readFileSync(new URL("../../../fixtures/worlds/sample-town.json", import.meta.url), "utf8"))["/world"];
type T = { name: string; mood: { value: string }; price: { amount: string | null; currency: string | null } };
const byMood = (m: string): T => sample.towers.find((x: T) => x.mood.value === m);
const MOODS = ["gloomy", "glum", "cheery", "giddy", "masked", "asleep"] as const;

test.beforeEach(() => {
  test.skip(FAKE_API, "no gated server, so no signed-in root");
});

async function serve(page: Page, towers: readonly unknown[], extra: Record<string, unknown> = {}) {
  await page.unroute("**/api/world");
  await page.route("**/api/world", (route) => route.fulfill({ json: { ...sample, ...extra, towers } }));
}

/** Every request the page sends other than a read. */
function writes(page: Page): string[] {
  const list: string[] = [];
  page.on("request", (r: Request) => {
    if (r.method() !== "GET" && r.method() !== "HEAD") list.push(`${r.method()} ${r.url()}`);
  });
  return list;
}

const storage = (page: Page) =>
  page.evaluate(() => JSON.stringify({ local: { ...localStorage }, session: { ...sessionStorage } }));

/** All the words the cart shows: the slate, and the panel when it is open. */
async function cartText(page: Page): Promise<string> {
  const slate = (await page.getByTestId("cart-slate").textContent()) ?? "";
  const panel = page.getByTestId("weigh-panel");
  return `${slate} ${(await panel.count()) ? await panel.textContent() : ""}`;
}

test("S101-AC12: no write request from the cart, and nothing stored, when the owner walks, weighs and closes", async ({ page }) => {
  await serve(page, [byMood("glum")]);
  const sent = writes(page);
  await page.goto("/");
  await worldReady(page);
  await expect.poll(() => cartLook(page)).toBe("glum");
  const before = await storage(page);
  await page.keyboard.down("ArrowUp");
  await page.waitForTimeout(600);
  await page.keyboard.up("ArrowUp");
  await page.getByRole("button", { name: "Weigh it" }).click();
  await expect(page.getByRole("dialog", { name: "Weigh his price" })).toBeVisible();
  await page.getByRole("button", { name: "Let him talk" }).click();
  await page.getByRole("button", { name: "Weigh it" }).click();
  await page.keyboard.press("Escape");
  await expect(page.getByTestId("weigh-panel")).toHaveCount(0);
  expect(sent, "no POST, PUT, PATCH or DELETE").toEqual([]);
  expect(await storage(page), "nothing stored by weighing").toBe(before);
});

// One test per look: six cold loads in one test ran past the 90 s limit on the CI runner.
for (const mood of MOODS) {
  test(`S101-AC13: the cart plays no sound and shows no count, for ${mood}`, async ({ page }) => {
    await page.addInitScript(() => {
      const w = window as unknown as { __sounds: number; AudioContext?: unknown; Audio?: unknown };
      w.__sounds = 0;
      const count = (C: unknown) =>
        typeof C === "function"
          ? new Proxy(C as new (...a: unknown[]) => object, { construct: (t, a) => (w.__sounds++, new t(...a)) })
          : C;
      w.AudioContext = count(w.AudioContext);
      w.Audio = count(w.Audio);
    });
    await serve(page, [byMood(mood)]);
    await page.goto("/");
    await worldReady(page);
    await expect.poll(() => cartLook(page)).toBe(mood);
    await page.getByRole("button", { name: "Weigh it" }).click();
    const text = await cartText(page);
    expect(text, 'no "3 of 9" count').not.toMatch(/\d+\s*(of|\/)\s*\d+/);
    expect(text, "no visits, days, streaks or reads").not.toMatch(/\b(visit(s|ed)?|streak|days? in a row|read \d|\d+ (days|times))\b/i);
    expect(await page.evaluate(() => (window as unknown as { __sounds: number }).__sounds), "no sound made").toBe(0);
    expect(await page.locator("audio, video").count()).toBe(0);
  });
}

test("S101-AC15: no world answer, mist and one line", async ({ page }) => {
  await page.route("**/api/world", (route) => route.abort("internetdisconnected"));
  await page.goto("/");
  await worldReady(page);
  await expect.poll(() => cartLook(page), { message: "the mist patch, no cart" }).toBe("unreachable");
  const slate = page.getByTestId("cart-slate");
  await expect(slate).toHaveText("Couldn't reach the market today.");
  await expect(slate).toHaveAttribute("aria-label", "Mr Market: Couldn't reach the market today.");
  await expect(page.getByRole("button", { name: "Weigh it" }), "nothing to weigh").toHaveCount(0);
  await expect.poll(async () => (await drawStats(page))?.draws ?? 0, { message: "the yard still opens" }).toBeGreaterThan(0);
  await page.getByRole("button", { name: "Plain view" }).click();
  await expect(page.getByTestId("cart-plain"), "the same one line in the Plain view, no price or name").toContainText(
    "Couldn't reach the market today.",
  );
  expect(await page.getByTestId("cart-plain").innerText()).not.toMatch(/\d/);
});

test("S101-AC18: a minute at the cart, or half an hour away, changes nothing; a new price shows only on a reload", async ({ page }) => {
  const t = byMood("glum");
  await serve(page, [t]);
  let worldReads = 0;
  page.on("request", (r) => {
    if (new URL(r.url()).pathname === "/api/world") worldReads++;
  });
  await page.clock.install();
  await page.goto("/");
  await worldReady(page);
  await expect.poll(() => cartLook(page)).toBe("glum");
  const body = await page.locator("body").innerText();
  const reads = worldReads;
  const live = page.locator("[role=alert], [role=status], [aria-live]:not([aria-live=off])");
  const liveBefore = await live.count();

  const moved = { ...t, price: { ...t.price, amount: "77" }, mood: { ...byMood("giddy").mood } };
  await serve(page, [moved]);
  const away = (hidden: boolean) =>
    page.evaluate((h) => {
      Object.defineProperty(document, "visibilityState", { value: h ? "hidden" : "visible", configurable: true });
      Object.defineProperty(document, "hidden", { value: h, configurable: true });
      document.dispatchEvent(new Event("visibilitychange"));
    }, hidden);
  await page.clock.fastForward("01:00");
  await away(true);
  await page.clock.fastForward("30:00");
  await away(false);

  expect(worldReads, "no fetch while he waits").toBe(reads);
  expect(await cartLook(page)).toBe("glum");
  expect(await page.locator("body").innerText(), "no notification, badge, count or timer appeared").toBe(body);
  await expect(live, "no new alert or status region").toHaveCount(liveBefore);
  await expect(page.getByTestId("cart-slate")).not.toContainText("77");

  await page.reload();
  await worldReady(page);
  await expect.poll(() => cartLook(page), { message: "a reload shows the new mood" }).toBe("giddy");
  await expect(page.getByTestId("cart-slate")).toContainText("77");
});

for (const [label, towers] of [
  ["the sample town", null],
  ["one asleep tower", [byMood("asleep")]],
] as const) {
  test(`S101-AC22: nothing opens by itself, with ${label}`, async ({ page }) => {
    if (towers) await serve(page, towers);
    const sent = writes(page);
    await page.clock.install();
    await page.goto("/");
    await worldReady(page);
    await expect.poll(() => cartLook(page)).not.toBe("none");
    const before = await storage(page);
    await page.clock.fastForward("05:00");
    await expect(page.getByRole("dialog")).toHaveCount(0);
    await expect(page.getByRole("button", { name: "Weigh it" })).toHaveAttribute("aria-expanded", "false");
    expect(sent, "nothing sent").toEqual([]);
    expect(await storage(page), "nothing stored").toBe(before);
  });
}

for (const mood of MOODS) {
  test(`S101-AC25: no price change in any cart string, on the slate, the panel or the Plain view, for ${mood}`, async ({ page }) => {
    const move = /%|(^|\s)[+-]\s?\d|\b(change[ds]?|rose|fell|gain(ed|s)?|los[st]|since|daily|weekly|yesterday|up|down)\b/i;
    await serve(page, [byMood(mood)]);
    await page.goto("/");
    await worldReady(page);
    await expect.poll(() => cartLook(page)).toBe(mood);
    await page.getByRole("button", { name: "Weigh it" }).click();
    expect(await cartText(page), "slate and panel").not.toMatch(move);
    await page.keyboard.press("Escape");
    await page.getByRole("button", { name: "Plain view" }).click();
    expect(await page.getByTestId("cart-plain").innerText(), "Plain view").not.toMatch(move);
  });
}

test("S101-AC26: sample mode, one Practice marker; the cart works as on real numbers", async ({ page }) => {
  await page.goto("/?place=yard");
  await worldReady(page);
  await expect.poll(() => cartLook(page)).not.toBe("none");
  await page.getByRole("button", { name: "Weigh it" }).click();
  await expect(page.getByRole("dialog", { name: "Weigh his price" })).toBeVisible();
  const text = await cartText(page);
  expect(text, "the cart adds no sample marker of its own").not.toMatch(/practice|sample|made[ -]up|demo|pretend|fake/i);
  await expect(page.getByText("Practice", { exact: true }), "S302's badge, once").toHaveCount(1);

  await page.route("**/api/world", (route) => route.fulfill({ json: { ...sample, mode: "real" } }));
  await page.reload();
  await worldReady(page);
  await page.getByRole("button", { name: "Weigh it" }).click();
  expect(await cartText(page), "the same words on real numbers").toBe(text);
  await expect(page.getByTestId("practice-badge"), "no marker at all on real numbers").toHaveCount(0);
});
