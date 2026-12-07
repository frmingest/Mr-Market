import { expect, test } from "@playwright/test";

/**
 * Read-only smoke test of the live Mr Market page (S001-AC18, AC9, AC16). It runs after every push to `main`, by hand,
 * and once a day, at 390 x 844 with touch (playwright.config.ts, project "smoke").
 *
 * It cannot change anything: every request that is not a GET is aborted before it leaves the browser, and the spec
 * sends none itself (scripts/tests/test_smoke_read_only.py, S001-AC10, checks both).
 *
 * Test titles matter: scripts/smoke_live.py reads them from the JSON report to name the one cause of a red run.
 * "S001-AC18 login screen over https..." means "login screen missing"; "S001-AC9..." means "/version lacks the commit"; any other
 * title is "another page check failed".
 *
 * Environment: SMOKE_BASE_URL (the live address, https) and SMOKE_EXPECTED_COMMIT (the merge commit's first 7 characters).
 */

const BASE = process.env.SMOKE_BASE_URL ?? "";
const EXPECTED = (process.env.SMOKE_EXPECTED_COMMIT ?? "").toLowerCase();

test.beforeAll(() => {
  if (!BASE) throw new Error("Set SMOKE_BASE_URL to the live address (see playwright.config.ts).");
});

test.beforeEach(async ({ page }) => {
  await page.route("**/*", (route) => {
    const request = route.request();
    if (request.method() !== "GET") return route.abort();
    return route.continue();
  });
});

test("S001-AC18 login screen over https at 390x844, no redirect, no world data", async ({ page }) => {
  const response = await page.goto("/");
  expect(response?.status(), "status of the page").toBe(200);
  expect(response?.request().redirectedFrom(), "no redirect: the root itself answers with the login screen").toBeNull();
  const landed = new URL(page.url());
  expect(landed.protocol, "served over https").toBe("https:");
  expect(landed.origin, "still on the address that was asked for").toBe(new URL(BASE).origin);
  expect(landed.pathname).toBe("/");
  expect(page.viewportSize()).toEqual({ width: 390, height: 844 });
  await expect(page.getByLabel("Passphrase"), "the login screen's passphrase field").toBeVisible();
  await expect(page.locator("canvas"), "no world drawn for a signed-out visitor").toHaveCount(0);
  await expect(page.getByRole("main")).not.toContainText(/hello/i);
});

test("S001-AC18 the page fetches only its own files and /version, and raises no error", async ({ page }) => {
  const origin = new URL(BASE).origin;
  const requested: string[] = [];
  const problems: string[] = [];
  page.on("request", (r) => requested.push(r.url()));
  page.on("pageerror", (err) => problems.push(`uncaught: ${err.message}`));
  page.on("console", (m) => m.type() === "error" && problems.push(`console: ${m.text()}`));
  await page.goto("/");
  await expect(page.getByLabel("Passphrase")).toBeVisible();
  await page.waitForLoadState("networkidle");
  const outside = requested.filter((url) => !url.startsWith("data:") && new URL(url).origin !== origin);
  expect(outside, "no request to another address").toEqual([]);
  const paths = requested.filter((url) => !url.startsWith("data:")).map((url) => new URL(url).pathname);
  expect(
    paths.filter((p) => p !== "/" && p !== "/version" && !p.startsWith("/assets/")),
    "only the page, its built files and /version",
  ).toEqual([]);
  expect(problems, problems.join("\n")).toEqual([]);
});

test("S001-AC9 /version names the merge commit", async ({ request }) => {
  expect(EXPECTED, "SMOKE_EXPECTED_COMMIT is the merge commit's first 7 characters").toMatch(/^[0-9a-f]{7}$/);
  const response = await request.get("/version"); // GET, no login, no cookie
  expect(response.status()).toBe(200);
  expect(response.headers()["content-type"]).toContain("application/json");
  expect(response.headers()["set-cookie"], "no cookie").toBeUndefined();
  const body = (await response.json()) as { commit?: unknown };
  expect(Object.keys(body)).toEqual(["commit"]);
  expect(body.commit).toBe(EXPECTED);
});

test("S001-AC16 title is Mr Market and lang is en", async ({ page }) => {
  await page.goto("/");
  await expect(page).toHaveTitle("Mr Market");
  await expect(page.locator("html")).toHaveAttribute("lang", "en");
});
