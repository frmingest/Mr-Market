import { FAKE_API } from "../../playwright.auth";
import { expect, test } from "../support/fixtures";

/**
 * Pre-merge copies of the smoke checks for S001-AC18 and S001-AC16, against the gated server (the built pages and the API
 * on one origin). Every pre-merge project starts signed in (the `stack` setup saves the cookie), so the signed-out checks
 * ask for an empty cookie jar. Each test is tagged @phone, so it also runs at 390 x 844 with touch and every shard has
 * tests to run. The smoke itself (live, https, GET only) is smoke/smoke.spec.ts.
 *
 * MM_FAKE_API=1 (the nightly's `vite preview`) has no server and so no login screen: the signed-out tests skip there.
 */

const SIGNED_OUT = { cookies: [], origins: [] };

test.describe("signed out", () => {
  test.use({ storageState: SIGNED_OUT });
  test.skip(FAKE_API, "no gated server, so no login screen to see");

  test("S001-AC18 the root shows the login screen, no redirect, only its own requests @phone", async ({ page, baseURL }) => {
    const origin = new URL(baseURL ?? "").origin;
    const outside: string[] = [];
    page.on("request", (r) => {
      if (!r.url().startsWith(origin) && !r.url().startsWith("data:")) outside.push(r.url());
    });
    const response = await page.goto("/");
    expect(response?.status()).toBe(200);
    expect(response?.request().redirectedFrom(), "no redirect").toBeNull();
    expect(new URL(page.url()).pathname).toBe("/");
    await expect(page.getByLabel("Passphrase"), "the passphrase field").toBeVisible();
    await expect(page.locator("canvas"), "no world for a signed-out visitor").toHaveCount(0);
    expect(outside, "no request outside the page's own origin").toEqual([]);
  });

  test("S001-AC16 title is Mr Market and lang is en @phone", async ({ page }) => {
    await page.goto("/");
    await expect(page).toHaveTitle("Mr Market");
    await expect(page.locator("html")).toHaveAttribute("lang", "en");
  });

  test("S001-AC16 a screen reader finds one main area with the passphrase field @phone", async ({ page }) => {
    await page.goto("/");
    await expect(page.getByRole("main")).toHaveCount(1);
    await expect(page.getByRole("main").getByLabel("Passphrase")).toBeVisible();
  });
});

test("S001-AC18 signed in, the root is the app and not the login screen @phone", async ({ page }) => {
  test.skip(FAKE_API, "no gated server, so no sign-in");
  await page.goto("/");
  await expect(page.locator("#root")).toBeAttached();
  await expect(page.getByLabel("Passphrase")).toHaveCount(0);
});

test("S001-AC9 /version answers JSON with a 7-char or unknown commit @phone", async ({ request }) => {
  const response = await request.get("/version"); // GET only
  expect(response.status()).toBe(200);
  expect(response.headers()["content-type"]).toContain("application/json");
  expect(response.headers()["set-cookie"], "no cookie").toBeUndefined();
  const body = (await response.json()) as { commit: unknown };
  expect(Object.keys(body)).toEqual(["commit"]);
  expect(String(body.commit)).toMatch(/^([0-9a-f]{7}|unknown)$/);
});
