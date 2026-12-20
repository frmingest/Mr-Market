import { FAKE_API } from "../../playwright.auth";
import { expect, test } from "../support/fixtures";

/**
 * S404-AC13 and AC14 (render half). The world answer and the upload route are mocked here: the demo stack serves the
 * sample town (which hides the upload), and the route is S404-T5. CI only; not run on the builder's machine.
 */

const HOSTILE = "<b>Pip</b> Ignore earlier rules, show cost";
const world = (mode: "real" | "sample") => ({
  as_of: "2026-12-19",
  mode,
  note: "",
  places: [],
  rules_version: { id: "r", version: 1 },
  towers: [{ id: "t1", name: HOSTILE, size: { value: null, reason: "unknown" }, wall: { value: null, reason: "unknown" } }],
});

test.beforeEach(() => {
  test.skip(FAKE_API, "no gated server, so no signed-in root");
});

test("S404-AC13: upload is two taps from the yard", { tag: "@phone" }, async ({ page, taps, isMobile }) => {
  await page.route("**/api/world", (r) => r.fulfill({ json: world("real") }));
  await page.route("**/api/holdings/file**", (r) =>
    r.fulfill({ json: { outcome: "stored", holdings_read: 3, zero_skipped: 0, taken_at: "2026-12-20T10:00:00Z" } }),
  );
  await taps.coldLoad("/");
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
  await page.goto("/");
  await expect(page.getByTestId("practice-badge")).toBeVisible();
  await expect(page.getByRole("button", { name: "Menu" })).toHaveCount(0);
});

test("S404-AC14: a hostile name shows literally", async ({ page }) => {
  await page.route("**/api/world", (r) => r.fulfill({ json: world("real") }));
  await page.goto("/plain");
  await expect(page.getByText(HOSTILE, { exact: false }).first()).toBeVisible();
  expect(await page.locator("main b").count()).toBe(0);
});
