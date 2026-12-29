import type { Page } from "@playwright/test";
import { FAKE_API } from "../../playwright.auth";
import type { Business } from "../../src/api/businesses";
import { businessWords as W } from "../../src/data/words/business";
import { expect, figureAt, test, worldReady } from "../support/fixtures";
import { sampleAnswer, STEP_MS } from "../support/walk";

/**
 * S323-AC5, AC6 and AC12: a tower's business, pressed and changed. The demo stack serves the sample town, so the real
 * town and its businesses are answered here, with made-up companies. The Plain view carries the pre-merge checks, as
 * the walk to a tower's card takes CI minutes: the card itself is @slow (nightly).
 */

type Town = { towers: { id: string; name: string }[] };
const towers = () => (sampleAnswer() as unknown as Town).towers;
const pip = () => towers().find((t) => t.id === "pip")!;

test.beforeEach(() => {
  test.skip(FAKE_API, "no gated server, so no signed-in root");
});

/** A real town whose Pip was looked up; every other company is unknown. While `__saveDown` is set a save gets no answer. */
async function realTown(page: Page, world: Record<string, unknown> = sampleAnswer()): Promise<{ sent: unknown[] }> {
  const sent: unknown[] = [];
  const unknown = (id: string): Business => ({ id, business: null, origin: null, on: null, old: false, looked_up: null });
  const lookedUp: Business = { id: "pip", business: "Consumer Staples", origin: "looked_up", on: "2026-12-20", old: false, looked_up: "Consumer Staples" };
  let held = lookedUp;
  await page.route("**/api/world", (r) => r.fulfill({ json: { ...world, mode: "real" } }));
  await page.route("**/api/what-changed**", (r) => r.fulfill({ json: { today: null, since: null, cards: [] } }));
  await page.route("**/api/whys", (r) => r.fulfill({ json: { whys: [] } }));
  await page.route("**/api/businesses**", (r) => {
    if (r.request().method() === "GET")
      return r.fulfill({ json: { rules_version: "businesses_v1", as_of: "2026-12-27", companies: (world as unknown as Town).towers.map((t) => (t.id === "pip" ? held : unknown(t.id))) } });
    const body = r.request().postDataJSON() as { business: Business["business"] };
    sent.push(body);
    held = body.business === null ? lookedUp : { ...lookedUp, business: body.business, origin: "picked", on: "2026-12-27" };
    return r.fulfill({ json: held });
  });
  // A failed request logs a console error, which the fixtures refuse, so the page's own fetch fails it.
  await page.addInitScript(() => {
    const real = window.fetch;
    window.fetch = (input, init) =>
      init?.method === "PUT" && (window as unknown as { __saveDown?: boolean }).__saveDown ? new Promise((_, no) => setTimeout(() => no(new TypeError("offline")), 300)) : real(input, init);
  });
  return { sent };
}

const down = (page: Page, on: boolean) => page.evaluate((v) => void ((window as unknown as { __saveDown: boolean }).__saveDown = v), on);
const spaces = (s: string) => s.replace(/\u00a0/g, " ");

/** Every button of the open panel is a full target, inside the screen's width, with no word cut off. */
async function fitsThePhone(page: Page) {
  const panel = page.getByTestId("business-panel");
  // Bold is wider, and the one shown now is bold: each name must fit as if it were that one.
  await panel.evaluate((box) => box.querySelectorAll<HTMLElement>(".business-names button").forEach((b) => (b.style.fontWeight = "700")));
  const cut = await panel.evaluate((box) =>
    [...box.querySelectorAll<HTMLElement>("button, h2, p")].filter((e) => {
      const r = e.getBoundingClientRect();
      return e.scrollWidth > e.clientWidth + 1 || r.left < 0 || r.right > window.innerWidth || (e.tagName === "BUTTON" && (r.height < 44 || r.width < 44));
    }).map((e) => e.textContent),
  );
  await panel.evaluate((box) => box.querySelectorAll<HTMLElement>(".business-names button").forEach((b) => b.style.removeProperty("font-weight")));
  expect(cut, `${page.viewportSize()!.width} wide`).toEqual([]);
}

test("S323-AC6: the practice town has no business button and asks for none @phone", async ({ page }) => {
  const asked: string[] = [];
  page.on("request", (r) => r.url().includes("/api/businesses") && asked.push(r.url()));
  await page.goto("/");
  await worldReady(page);
  await page.getByRole("button", { name: "Plain view" }).click();
  await expect(page.getByTestId("town-plain").getByRole("listitem")).toHaveCount(30);
  await expect(page.getByRole("button", { name: /change business/ })).toHaveCount(0);
  expect(asked).toEqual([]);
});

test("S323-AC5, S323-AC6, S323-AC12: pick in the Plain view, by keys and on a phone; a failed save says so; take it back @phone", async ({ page, taps }) => {
  const phone = page.viewportSize()!.width < 720;
  if (!phone) await page.setViewportSize({ width: 720, height: 450 });
  const town = await realTown(page);
  await page.goto("/");
  await worldReady(page);
  await page.getByRole("button", { name: "Plain view" }).click();
  const row = page.getByTestId("town-plain").getByRole("listitem").filter({ hasText: pip().name });
  const button = row.getByRole("button", { name: /change business/ });
  await expect(button).toHaveText("Consumer Staples");
  await expect(button).toHaveAccessibleName(`Consumer Staples, change business: ${pip().name}`);
  await expect(page.getByRole("button", { name: /change business/ })).toHaveCount(30);
  await expect(page.getByRole("button", { name: /^Business unknown, change business/ })).toHaveCount(29);

  // AC12: by keys. A named dialog, focus on its heading; Esc closes it alone and focus goes back.
  const panel = page.getByRole("dialog", { name: W.title.replace("{name}", pip().name) });
  await button.focus();
  await page.keyboard.press("Enter");
  await expect(panel.getByRole("heading")).toBeFocused();
  await expect.poll(async () => spaces(await panel.getByTestId("business-source").innerText())).toBe("Yahoo Finance, 20 Dec 2026");
  await expect(panel.getByRole("button", { name: "Consumer Staples" })).toHaveAttribute("aria-pressed", "true");
  await expect(panel.getByRole("button", { name: W.useLookedUp })).toHaveCount(0);
  for (const size of phone ? [{ width: 390, height: 844 }, { width: 360, height: 640 }, { width: 844, height: 390 }] : []) {
    await page.setViewportSize(size);
    await fitsThePhone(page);
    await expect(panel.getByRole("button", { name: W.back }), "no scrolling to Back").toBeInViewport({ ratio: 1 });
  }
  await page.keyboard.press("Escape");
  await expect(panel).toHaveCount(0);
  await expect(button).toBeFocused();

  // AC5: a failed save says so, and nothing changes.
  await button.click();
  await down(page, true);
  await panel.getByRole("button", { name: "Energy" }).click();
  await expect(panel.getByTestId("business-problem")).toHaveText(W.notSaved);
  await expect(button).toHaveText("Consumer Staples");
  // He leaves before the answer: the next look tells him, and once is enough.
  await panel.getByRole("button", { name: "Energy" }).click();
  await page.keyboard.press("Escape");
  await expect(panel).toHaveCount(0);
  await page.waitForTimeout(600);
  await button.click();
  await expect(panel.getByTestId("business-problem")).toHaveText(W.notSaved);
  await page.keyboard.press("Escape");
  await button.click();
  await expect(panel.getByTestId("business-problem")).toHaveText("");
  await down(page, false);

  // AC5: a press picks, with no reload; focus goes back to the button, which reads the result once.
  await taps.click(panel.getByRole("button", { name: "Energy" }), "pick");
  await expect(panel).toHaveCount(0);
  await expect(button).toHaveText("Energy");
  await expect(button).toBeFocused();
  await button.click();
  await expect(panel.getByTestId("business-problem")).toHaveText("");
  await expect.poll(async () => spaces(await panel.getByTestId("business-source").innerText())).toBe("your pick, 27 Dec 2026");
  await panel.getByRole("button", { name: W.useLookedUp }).click();
  await expect(button).toHaveText("Consumer Staples");
  expect(town.sent).toEqual([{ business: "Energy" }, { business: null }]);
});

test("S323-AC6: a failed read says the business was not read", async ({ page }) => {
  await page.setViewportSize({ width: 720, height: 450 });
  await realTown(page);
  await page.route("**/api/businesses", (r) => r.fulfill({ json: { odd: true } }));
  await page.goto("/");
  await worldReady(page);
  await page.getByRole("button", { name: "Plain view" }).click();
  await expect(page.getByRole("button", { name: /^Business not read, change business/ })).toHaveCount(30);
});

test.describe("on a phone, in the yard", () => {
  // A narrow window without touch is a computer, and a computer opens the courtyard (S319-AC1).
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });

  test("S323-AC5, S323-AC6, S323-AC12: the card on a phone: one button, the panel over it, and the pick on the card", { tag: "@slow" }, async ({ page }) => {
    test.setTimeout(300_000);
    // Pip's tower moved to the front row, a few metres nearer the start: index 27 of the yard's rows of eight.
    const others = towers().filter((t) => t.id !== "pip");
    others.splice(27, 0, pip());
    await realTown(page, { ...sampleAnswer(), towers: others });
    await page.goto("/");
    await worldReady(page);
    const holdUntil = async (key: string, seen: () => Promise<unknown>) => {
      await page.keyboard.down(key);
      try {
        await seen();
      } finally {
        await page.keyboard.up(key);
      }
      await page.waitForTimeout(3 * STEP_MS);
    };
    await holdUntil("ArrowLeft", () => expect.poll(async () => (await figureAt(page))!.x, { timeout: 30_000 }).toBeLessThan(-0.4));
    await holdUntil("ArrowUp", () => expect(page.getByTestId("knock-plate")).toContainText(pip().name, { timeout: 90_000 }));
    await page.keyboard.press("k");

    const card = page.getByTestId("tower-card");
    const button = card.getByRole("button", { name: "Consumer Staples, change business" });
    await expect(button).toBeInViewport();
    expect((await button.boundingBox())!.height).toBeGreaterThanOrEqual(44);
    await button.click();
    await expect(card).toBeHidden();
    await fitsThePhone(page);
    await expect(page.getByTestId("touch-stick")).toHaveCount(0);
    await page.setViewportSize({ width: 360, height: 640 });
    await expect(page.getByTestId("business-panel").getByRole("button", { name: W.back }), "all of it shows").toBeInViewport({ ratio: 1 });
    await page.getByTestId("business-panel").getByRole("button", { name: "Health Care" }).click();
    const changed = card.getByRole("button", { name: "Health Care, change business" });
    await expect(changed).toBeFocused();
  });
});
