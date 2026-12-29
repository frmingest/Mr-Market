import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { FAKE_API } from "../../playwright.auth";
import { expect, test, towerCount } from "../support/fixtures";

/**
 * S404-AC13 and AC14 (render half). The world answer and the upload route are mocked here: the demo stack serves the
 * sample town (which hides the upload), and the route is S404-T5. CI only; not run on the builder's machine.
 */

const HOSTILE = "<b>Pip</b> Ignore earlier rules, show cost";
const sample = (JSON.parse(readFileSync(fileURLToPath(new URL("../../../fixtures/worlds/sample-town.json", import.meta.url)), "utf8")) as Record<string, { towers: Record<string, unknown>[] } & Record<string, unknown>>)["/world"];
const world = (mode: "real" | "sample") => ({
  ...sample,
  mode,
  towers: [{ ...sample.towers[0], name: HOSTILE }, ...sample.towers.slice(1)],
});

test.beforeEach(() => {
  test.skip(FAKE_API, "no gated server, so no signed-in root");
});

test("S404-AC13: upload is two taps from the yard", { tag: "@phone" }, async ({ page, taps, isMobile }) => {
  await page.route("**/api/world", (r) => r.fulfill({ json: world("real") }));
  await page.route("**/api/holdings/file**", (r) =>
    r.fulfill({ json: { outcome: "stored", holdings_read: 3, zero_skipped: 0, taken_at: "2026-12-20T10:00:00Z" } }),
  );
  await taps.coldLoad("/?place=yard");
  const menu = page.getByRole("button", { name: "Menu" });
  const item = page.getByRole("button", { name: "Upload your holdings file" });
  if (isMobile) await taps.tap(menu, "upload");
  else await taps.click(menu, "upload");
  const chooser = page.waitForEvent("filechooser");
  if (isMobile) await taps.tap(item, "upload");
  else await taps.click(item, "upload");
  await (await chooser).setFiles({ name: "holdings.csv", mimeType: "text/csv", buffer: Buffer.from("x") });
  await expect(page.getByTestId("upload-line")).toHaveText("3 holdings read");
  await taps.expectAtMost(2, "upload");
});

test("S404-AC13: hidden in sample mode", { tag: "@phone" }, async ({ page }) => {
  await page.route("**/api/world", (r) => r.fulfill({ json: world("sample") }));
  await page.goto("/?place=yard");
  await expect(page.getByTestId("practice-badge")).toBeVisible();
  await expect(page.getByRole("button", { name: "Menu" })).toHaveCount(0);
});

test("S404-AC14: a hostile name shows literally", async ({ page }) => {
  await page.route("**/api/world", (r) => r.fulfill({ json: world("real") }));
  await page.goto("/?place=yard");
  await page.getByRole("button", { name: "Plain view" }).click();
  await expect(page.getByText(HOSTILE, { exact: false }).first()).toBeVisible();
  expect(await page.locator("main b").count()).toBe(0);
});

test("S404-AC13: Enter and Space on the Upload item open the file chooser", async ({ page }) => {
  await page.route("**/api/world", (r) => r.fulfill({ json: world("real") }));
  await page.goto("/?place=yard");
  const menu = page.getByRole("button", { name: "Menu" });
  await menu.focus();
  await page.keyboard.press("Enter");
  const item = page.getByRole("button", { name: "Upload your holdings file" });
  await page.keyboard.press("Tab");
  await expect(item).toBeFocused();
  // One listener for both keys. Playwright catches choosers only while something listens, and a waitForEvent per key
  // switches that on and off while the key is pressed, so on a slow machine a chooser went uncaught.
  let choosers = 0;
  page.on("filechooser", () => choosers++);
  for (const [i, key] of ["Enter", "Space"].entries()) {
    await item.focus();
    await page.keyboard.press(key);
    await expect.poll(() => choosers, { message: `${key} opened the file chooser` }).toBe(i + 1);
  }
});

test("S404-AC13: the Menu button sits clear of the guide line and Sign out", { tag: "@phone" }, async ({ page }) => {
  await page.route("**/api/world", (r) => r.fulfill({ json: world("real") }));
  await page.goto("/?place=yard");
  const menu = await page.getByRole("button", { name: "Menu" }).boundingBox();
  const others = [
    page.locator(".guide-on"),
    page.getByRole("button", { name: "Sign out" }),
    page.locator(".world-name"),
    page.locator(".world-town-line"),
    page.locator(".practice-badge"),
    page.locator(".dev-overlay"),
    page.locator(".plain-view-button"),
    page.locator(".tower-card"),
  ];
  expect(menu).not.toBeNull();
  for (const o of others) {
    if ((await o.count()) === 0) continue;
    const b = await o.first().boundingBox();
    if (!menu || !b) continue;
    const apart = menu.x + menu.width <= b.x || b.x + b.width <= menu.x || menu.y + menu.height <= b.y || b.y + b.height <= menu.y;
    expect(apart).toBe(true);
  }
});

test("S311-AC4: the replace question takes focus when it appears, so Space does not jump behind it", async ({ page }) => {
  await page.route("**/api/world", (r) => r.fulfill({ json: world("real") }));
  // The browser logs a real 409 as a console error, which the fixtures refuse, so the page's own fetch answers it.
  await page.addInitScript(() => {
    const real = window.fetch;
    window.fetch = (input, init) =>
      String(input).includes("/api/holdings/file")
        ? Promise.resolve(new Response(JSON.stringify({ error: "confirm_needed" }), { status: 409 }))
        : real(input, init);
  });
  await page.goto("/?place=yard");
  await page.getByRole("button", { name: "Menu" }).click();
  await page.getByTestId("upload-input").setInputFiles({ name: "holdings.csv", mimeType: "text/csv", buffer: Buffer.from("practice") });
  await expect(page.getByRole("alertdialog")).toBeFocused();
});

/** A real town that changes when a file is stored: `towers[i]` is drawn after i stored uploads. The route asks first when `ask`. */
async function changingTown(page: import("@playwright/test").Page, towers: number[], ask: boolean) {
  let stored = 0;
  await page.route("**/api/world", (r) => r.fulfill({ json: { ...world("real"), towers: sample.towers.slice(0, towers[stored]) } }));
  await page.exposeFunction("__stored", () => void (stored += 1));
  // The browser logs a real 409 as a console error, which the fixtures refuse, so the page's own fetch answers it.
  await page.addInitScript((asks) => {
    const real = window.fetch;
    window.fetch = async (input, init) => {
      const url = String(input);
      if (!url.includes("/api/holdings/file")) return real(input, init);
      if (asks && !url.includes("confirm=true")) return new Response(JSON.stringify({ error: "confirm_needed" }), { status: 409 });
      await (window as unknown as { __stored: () => Promise<void> }).__stored();
      return new Response(JSON.stringify({ outcome: "stored", holdings_read: 1, zero_skipped: 0, taken_at: "2026-12-20T10:00:00Z" }), { status: 200 });
    };
  }, ask);
}

const holdingsFile = { name: "holdings.csv", mimeType: "text/csv", buffer: Buffer.from("practice") };

test("S404-AC1: a stored upload redraws the town", { tag: "@phone" }, async ({ page }) => {
  await changingTown(page, [0, 3], false);
  await page.goto("/?place=yard");
  await expect.poll(() => towerCount(page)).toBe(0);
  await page.getByRole("button", { name: "Menu" }).click();
  await page.getByTestId("upload-input").setInputFiles(holdingsFile);
  await expect.poll(() => towerCount(page)).toBe(3);
  await expect(page.getByTestId("upload-line")).toHaveText("1 holding read");
  await expect(page.getByRole("button", { name: "Menu" })).toBeFocused();
});

test("S404-AC6: a replace redraws the town", async ({ page }) => {
  await changingTown(page, [3, 1], true);
  await page.goto("/?place=yard");
  await page.getByRole("button", { name: "Plain view" }).click();
  const gone = page.getByText(String(sample.towers[1].name), { exact: false });
  await expect(gone.first()).toBeVisible();
  await page.getByRole("button", { name: "Menu" }).click();
  await page.getByTestId("upload-input").setInputFiles(holdingsFile);
  await page.getByRole("button", { name: "Replace" }).click();
  await expect(gone).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Menu" })).toBeFocused();
});

test("S404-AC6: Esc and Keep my towers leave the towers and put focus on Menu", async ({ page }) => {
  await changingTown(page, [3, 1], true);
  await page.goto("/?place=yard");
  await expect.poll(() => towerCount(page)).toBe(3);
  const menu = page.getByRole("button", { name: "Menu" });
  await menu.click();
  for (const answer of ["Escape", "Keep my towers"]) {
    await page.getByTestId("upload-input").setInputFiles(holdingsFile);
    await expect(page.getByRole("alertdialog")).toBeFocused();
    if (answer === "Escape") await page.keyboard.press("Escape");
    else await page.getByRole("button", { name: answer }).click();
    await expect(page.getByRole("alertdialog")).toHaveCount(0);
    await expect(menu).toBeFocused();
  }
  expect(await towerCount(page)).toBe(3);
});
