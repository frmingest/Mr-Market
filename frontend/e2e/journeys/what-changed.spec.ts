import { readFileSync } from "node:fs";
import type { Page, Request } from "@playwright/test";
import { FAKE_API } from "../../playwright.auth";
import { cardState, cartLook, expect, seedSave, test, worldReady } from "../support/fixtures";

/**
 * S105-AC1, AC2, AC5, AC6 and AC7: the "What changed?" card in the yard. The world answer is the sample town cut to one
 * tower and marked "real", so the cart speaks for it; the card's route is fulfilled here, as the CI stack runs in sample
 * mode and stores no nights (S105 plan, test approach). Every word on the card comes from the app, never the route.
 */

const sample = JSON.parse(readFileSync(new URL("../../../fixtures/worlds/sample-town.json", import.meta.url), "utf8"))["/world"];
type T = { id: string; mood: { value: string } };
const tower: T = sample.towers.find((x: T) => x.mood.value === "gloomy");
const LAST = "2026-12-07"; // a Monday
const TODAY = "2026-12-14";
const card = (over: Record<string, unknown> = {}) => ({ tower: tower.id, was: "cheery", now: "gloomy", right: "fog", changed: null, ...over });

test.beforeEach(() => {
  test.skip(FAKE_API, "no gated server, so no signed-in root");
});

/** Serves the one-tower world (real unless told) and the route; returns the route's request URLs. */
async function serve(page: Page, answer: unknown, mode: "real" | "sample" = "real"): Promise<string[]> {
  const asked: string[] = [];
  await page.route("**/api/world", (route) => route.fulfill({ json: { ...sample, mode, towers: [tower] } }));
  await page.route("**/api/what-changed**", (route) => {
    asked.push(route.request().url());
    return route.fulfill({ json: answer });
  });
  return asked;
}

const lastLook = (page: Page) => page.evaluate(() => localStorage.getItem("mm.lastLook"));

/** Every request the page sends after this call. */
function sent(page: Page): string[] {
  const list: string[] = [];
  page.on("request", (r: Request) => list.push(`${r.method()} ${new URL(r.url()).pathname}`));
  return list;
}

async function openCard(page: Page, slot = 0, answer = { today: TODAY, since: LAST, cards: [card()] }) {
  await seedSave(page, "mm.lastLook", { day: LAST, slot });
  const asked = await serve(page, answer);
  await page.goto("/?place=yard");
  await worldReady(page);
  await expect(page.getByRole("dialog", { name: /What changed\?/ })).toBeVisible();
  return asked;
}

test("S105-AC1: a counted change opens the card with focus on his line, the right answer one slot on", async ({ page }) => {
  const asked = await openCard(page, 0);
  expect(asked.map((u) => new URL(u).search)).toEqual([`?since=${LAST}`]);
  const line = page.locator("#what-changed-line");
  await expect(line).toHaveText("He was Cheery on Monday. Now he's Gloomy. What changed?");
  await expect(line).toBeFocused();
  const labels = await page.getByTestId("what-changed").getByRole("button").allInnerTexts();
  expect(labels, "fog is right; last slot 0, so it sits in slot 1").toEqual(["Only the price", "Can't tell yet", "The business", "Close"]);
  expect(JSON.parse((await lastLook(page))!), "today stored, with the new slot").toEqual({ day: TODAY, slot: 1 });
  expect(await cardState(page)).toBe("open");
  await page.getByRole("button", { name: "Can't tell yet" }).click();
  await expect(page.getByTestId("what-changed-result")).toHaveText("Caught it: too foggy to tell.");
  await expect(page.getByTestId("what-changed-result")).toBeFocused();
  await expect(page.getByRole("button", { name: "Only the price" }), "the answers give way to the result").toHaveCount(0);
  expect(await cardState(page)).toBe("answered");
});

test("S105-AC2: no last look asks with no since, stores today and opens no card", async ({ page }) => {
  const asked = await serve(page, { today: TODAY, since: null, cards: [] });
  await page.goto("/?place=yard");
  await worldReady(page);
  await expect.poll(() => lastLook(page)).not.toBeNull();
  expect(asked.map((u) => new URL(u).search)).toEqual([""]);
  expect(JSON.parse((await lastLook(page))!)).toEqual({ day: TODAY, slot: null });
  await expect(page.getByTestId("what-changed")).toHaveCount(0);
  expect(await cardState(page)).toBe("none");
  await expect.poll(() => cartLook(page), "the cart keeps its S101 look").toBe("gloomy");
});

test("S105-AC2: a change that does not count, or another tower's change, opens no card", async ({ page }) => {
  await seedSave(page, "mm.lastLook", { day: LAST, slot: 2 });
  await serve(page, { today: TODAY, since: LAST, cards: [card({ tower: "not-the-cart" })] });
  await page.goto("/?place=yard");
  await worldReady(page);
  await expect.poll(() => lastLook(page)).toContain(TODAY);
  expect(JSON.parse((await lastLook(page))!), "the slot stays when no card opens").toEqual({ day: TODAY, slot: 2 });
  await expect(page.getByTestId("what-changed")).toHaveCount(0);
  expect(await cardState(page)).toBe("none");
});

test("S105-AC2: sample mode never asks and opens no card", async ({ page }) => {
  await seedSave(page, "mm.lastLook", { day: LAST, slot: 0 });
  const asked = await serve(page, { today: TODAY, since: LAST, cards: [card()] }, "sample");
  await page.goto("/?place=yard");
  await worldReady(page);
  await expect.poll(() => cartLook(page)).toBe("gloomy");
  expect(asked, "no call to the route in sample mode").toEqual([]);
  await expect(page.getByTestId("what-changed")).toHaveCount(0);
  expect(JSON.parse((await lastLook(page))!), "the last look is left as it was").toEqual({ day: LAST, slot: 0 });
});

test("S105-AC5: no price change or percentage on the card or any result line", async ({ page }) => {
  await openCard(page, 1, { today: TODAY, since: LAST, cards: [card({ right: "business", changed: { fact: "wall", value: "brick" } })] });
  const move = /%|[+-]\s?\d|\d|\b(daily|weekly|yesterday|rose|fell|percent)\b/i;
  expect(await page.getByTestId("what-changed").innerText()).not.toMatch(move);
  await page.getByRole("button", { name: "The business" }).click();
  await expect(page.getByTestId("what-changed-result")).toHaveText("Caught it: its walls went brick.");
  expect(await page.getByTestId("what-changed").innerText()).not.toMatch(move);
});

test("S105-AC6: opening and answering play no sound and run no animation", async ({ page }) => {
  await page.addInitScript(() => {
    const w = window as unknown as { __sounds: number; AudioContext?: unknown; Audio?: unknown };
    w.__sounds = 0;
    const count = (C: unknown) =>
      typeof C === "function" ? new Proxy(C as new (...a: unknown[]) => object, { construct: (t, a) => (w.__sounds++, new t(...a)) }) : C;
    w.AudioContext = count(w.AudioContext);
    w.Audio = count(w.Audio);
  });
  await openCard(page, 2, { today: TODAY, since: LAST, cards: [card({ right: "price" })] });
  await page.getByRole("button", { name: "Only the price" }).click();
  await expect(page.getByTestId("what-changed-result")).toHaveText("Caught it: only the price moved.");
  expect(await page.evaluate(() => (window as unknown as { __sounds: number }).__sounds), "no sound made").toBe(0);
  expect(await page.getByTestId("what-changed").evaluate((el) => el.getAnimations({ subtree: true }).length), "no animation").toBe(0);
  await expect(page.locator("audio, video, canvas.confetti")).toHaveCount(0);
});

test("S105-AC7: closing without answering sends nothing and stores nothing; focus goes back", async ({ page }) => {
  await openCard(page);
  const stored = await page.evaluate(() => JSON.stringify({ ...localStorage }));
  const after = sent(page);
  await page.keyboard.press("Escape");
  await expect(page.getByTestId("what-changed")).toHaveCount(0);
  expect(await cardState(page)).toBe("none");
  await expect(page.locator("#what-changed-line")).toHaveCount(0);
  expect(await page.evaluate(() => document.activeElement?.closest("[data-testid=what-changed]") ?? null), "focus left the card").toBeNull();
  expect(after.filter((r) => r.includes("/api/")), "no request to the server").toEqual([]);
  expect(await page.evaluate(() => JSON.stringify({ ...localStorage })), "nothing stored by closing").toBe(stored);
});

test("S105-AC7: answering, then Close, sends nothing and stores nothing", async ({ page }) => {
  await openCard(page);
  const stored = await page.evaluate(() => JSON.stringify({ ...localStorage }));
  const after = sent(page);
  await page.getByRole("button", { name: "The business" }).click();
  await expect(page.getByTestId("what-changed-result")).toHaveText("Missed: too foggy to tell.");
  await page.getByTestId("what-changed").getByRole("button", { name: "Close" }).click();
  await expect(page.getByTestId("what-changed")).toHaveCount(0);
  expect(after.filter((r) => r.includes("/api/")), "no request to the server").toEqual([]);
  expect(await page.evaluate(() => JSON.stringify({ ...localStorage })), "nothing stored by answering").toBe(stored);
});
