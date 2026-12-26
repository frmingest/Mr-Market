import { readFileSync } from "node:fs";
import { FAKE_API } from "../../playwright.auth";
import { cartLook, expect, test, worldReady } from "../support/fixtures";

/**
 * S101-AC5, AC30 and AC28: Mr Market's slate, "Weigh it" and the Plain view. Each test serves the sample town, cut down
 * where it needs one look (S101 plan decision 11). Words are read from the page; no number is computed here.
 */

const sample = JSON.parse(readFileSync(new URL("../../../fixtures/worlds/sample-town.json", import.meta.url), "utf8"))["/world"];
type T = { name: string; mood: { value: string; reason: string | null }; price: { amount: string | null; currency: string | null; as_of: string | null } };
const byMood = (m: string): T => sample.towers.find((x: T) => x.mood.value === m);

test.beforeEach(() => {
  test.skip(FAKE_API, "no gated server, so no signed-in root");
});

async function serve(page: import("@playwright/test").Page, towers: unknown[]) {
  await page.route("**/api/world", (route) => route.fulfill({ json: { ...sample, towers } }));
}

test("S101-AC5: Weigh it opens the worth panel in one tap, and Let him talk closes it @phone", async ({ page, taps }) => {
  const t = byMood("glum");
  await serve(page, [t]);
  await taps.coldLoad("/");
  await expect.poll(() => cartLook(page)).toBe("glum");
  await taps.click(page.getByRole("button", { name: "Weigh it" }), "Weigh it");
  const panel = page.getByRole("dialog", { name: "Weigh his price" });
  await expect(panel).toBeVisible();
  await taps.expectAtMost(1, "weigh his price");
  await expect(panel.getByRole("heading", { name: "Weigh his price" })).toBeFocused();
  await expect(panel).toContainText(t.name);
  await expect(panel).toContainText(`Price: ${t.price.amount} ${t.price.currency}, on ${t.price.as_of}`);
  await expect(panel).toContainText(/Worth guesses: low .+, middle .+, high .+, on \d{4}-\d{2}-\d{2}/);
  await expect(panel).toContainText("Some room");
  await panel.getByRole("button", { name: "Let him talk" }).click();
  await expect(panel).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Weigh it" })).toBeFocused();
});

for (const [mood, missing] of [
  ["asleep", ["Price: price is older than 5 days", "Back soon"]],
  ["masked", ["Worth guesses: no worth range stored"]],
] as const) {
  test(`S101-AC5: for ${mood} the panel shows the answer's reason in place of what is missing`, async ({ page }) => {
    await serve(page, [byMood(mood)]);
    await page.goto("/");
    await worldReady(page);
    await page.getByRole("button", { name: "Weigh it" }).click();
    const panel = page.getByRole("dialog", { name: "Weigh his price" });
    for (const line of missing) await expect(panel).toContainText(line);
    await page.keyboard.press("Escape");
    await expect(panel).toHaveCount(0);
  });
}

test("S101-AC30, S316-AC8: the cart reads Mr Market, the tower's name, then S501's spoken text", async ({ page }) => {
  const t = byMood("masked");
  await serve(page, [t]);
  await page.goto("/");
  await worldReady(page);
  await expect(page.getByRole("region", { name: `Mr Market, ${t.name}: No worth guess yet. ${t.mood.reason}` })).toBeVisible();
  await expect(page.getByTestId("cart-slate")).not.toHaveAttribute("aria-live", /.*/);
});

test.describe("reduced motion", () => {
  test.use({ reducedMotion: "reduce" });
  test("S101-AC30: under reduced motion the cart is still: no animation loop runs", async ({ page }) => {
    await page.goto("/");
    await worldReady(page);
    await expect.poll(() => cartLook(page)).not.toBe("none");
    const loops = await page.evaluate(() => (window as unknown as { __mm: { activeLoops(): number | null } }).__mm.activeLoops());
    expect(loops).toBe(0);
  });
});

test("S316-AC5: the hero at rest and Mr Market are the only two loops, and one when he sleeps behind his shutters", async ({ page }) => {
  const loops = () => page.evaluate(() => (window as unknown as { __mm: { activeLoops(): number | null } }).__mm.activeLoops());
  for (const [mood, count] of [["giddy", 2], ["asleep", 1]] as const) {
    await page.unrouteAll({ behavior: "wait" });
    await serve(page, [byMood(mood)]);
    await page.goto("/");
    await worldReady(page);
    await expect.poll(() => cartLook(page)).toBe(mood);
    await expect.poll(loops, { message: `loops with him ${mood}`, timeout: 30_000 }).toBe(count);
  }
});

test("S101-AC28: the slate names one tower; the same answer shows the same tower", async ({ page }) => {
  const towers = [byMood("cheery"), byMood("gloomy"), byMood("giddy")];
  await serve(page, towers);
  await page.goto("/");
  await worldReady(page);
  const first = await page.locator(".cart-slate-name").textContent();
  expect(towers.map((t) => t.name)).toContain(first);
  await page.reload();
  await worldReady(page);
  await expect(page.locator(".cart-slate-name")).toHaveText(first!);
});

test("S101-AC28: with no towers the cart is empty and says so, with nothing to weigh", async ({ page }) => {
  await serve(page, []);
  await page.goto("/");
  await worldReady(page);
  await expect.poll(() => cartLook(page)).toBe("empty");
  await expect(page.getByTestId("cart-slate")).toContainText("No towers to price yet");
  await expect(page.getByRole("button", { name: "Weigh it" })).toHaveCount(0);
});

test("S101-AC5: the Plain view lists Mr Market, plain with the panel's lines", async ({ page }) => {
  const t = byMood("gloomy");
  await serve(page, [t]);
  await page.goto("/");
  await worldReady(page);
  await page.getByTestId("plain-view-button").click();
  const block = page.getByTestId("cart-plain");
  await expect(block.getByRole("heading", { name: "Mr Market, plain" })).toBeVisible();
  await expect(block).toContainText(t.name);
  await expect(block).toContainText("Lots of room");
});
