import { expect, test } from "../support/fixtures";

/**
 * Pre-merge copies of the smoke checks for S001-AC8 and S001-AC16, against the built page (vite preview). Each test is
 * tagged @phone, so it also runs at 390 x 844 with touch, and every shard has tests to run.
 * The smoke itself (live, https, GET only) is S001-T3.
 */

test("S001-AC8 the page says hello, no redirect, only its own requests @phone", async ({ page, baseURL }) => {
  const origin = new URL(baseURL ?? "").origin;
  const outside: string[] = [];
  page.on("request", (r) => {
    if (!r.url().startsWith(origin) && !r.url().startsWith("data:")) outside.push(r.url());
  });
  const response = await page.goto("/");
  expect(response?.status()).toBe(200);
  expect(response?.request().redirectedFrom(), "no redirect").toBeNull();
  expect(new URL(page.url()).pathname).toBe("/");
  await expect(page.getByRole("main")).toHaveText(/^\s*hello\s*$/i);
  expect(outside, "no request outside the page's own origin").toEqual([]);
});

test("S001-AC16 title is Mr Market and lang is en @phone", async ({ page }) => {
  await page.goto("/");
  await expect(page).toHaveTitle("Mr Market");
  await expect(page.locator("html")).toHaveAttribute("lang", "en");
});

test("S001-AC16 a screen reader finds one main area that says hello @phone", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("main")).toHaveText(/^hello$/i);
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
