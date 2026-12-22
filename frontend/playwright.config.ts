import { defineConfig, devices } from "@playwright/test";
import { AUTH_FILE, FAKE_API } from "./playwright.auth";

/**
 * Mr Market browser tests. Copy to frontend/playwright.config.ts (starter kit, handbook/06-quality).
 * Built from Aladdin's frontend/playwright.config.ts; what changed and why is in handbook/06-quality/README.md.
 *
 * Folders under e2e/ and the project that runs each:
 *   setup/stack.setup.ts  stack      waits for the stack, signs in through the real login, saves the state. Every pre-merge
 *                                    project depends on it and starts signed in, so one broken stack is one clear failure.
 *   scene/                scene      one cold load per place: world ready, tab title, no console error, draw calls
 *                                    under the budget in perf/budgets.json. Pre-merge.
 *   scene/no-webgl.spec   no-webgl   WebGL switched off: the page explains it and offers the Plain view. Pre-merge.
 *   journeys/             journeys   the spec flows, one acceptance criterion per test, tap counts. Pre-merge, sharded.
 *                         phone      the journeys tagged @phone, on a 390x844 touch screen. Pre-merge.
 *   selftest/             selftest   the fixtures bite: starts selftest/inner.config.ts (tests that fail on purpose) and checks each
 *                                    failure. Needs no demo stack. Pre-merge, once per run (S601-AC5, S601-AC8).
 *   nightly/              timing     signed-in /api/world timings for the p95 (S601-AC13). Nightly real-server leg only.
 *   visual/               visual     screenshots against baselines. Nightly, report-only until 20 green nights.
 *   smoke/                smoke      read-only checks of the deployed site. After each deploy. Never writes.
 *   playtest/             playtest   a person's look-and-feel runs (screenshots, phone, reduced motion). Never in CI.
 *
 * Tags: @slow runs nightly only. @phone also runs on the phone project. @visual is a screenshot test.
 * A test may not raise its own timeout above 90 s unless it is tagged @slow (fixtures.ts enforces this).
 */

const CI = !!process.env.CI;
// One origin: the gated server serves the build and the API (S901-AC9). "localhost", not 127.0.0.1, so the session cookie
// (a secure-context cookie) is kept. E2E_FRONTEND_URL is only for MM_FAKE_API=1 runs (the nightly's `vite preview`).
const FRONTEND = process.env.E2E_FRONTEND_URL ?? "http://localhost:8000";
// Every pre-merge project starts signed in from the state the `stack` setup project saved (S601-AC11).
const PRE_MERGE = { dependencies: ["stack"], use: { baseURL: FRONTEND, ...(FAKE_API ? {} : { storageState: AUTH_FILE }) } };

export default defineConfig({
  testDir: "./e2e",
  outputDir: "./test-results",
  timeout: 60_000,
  expect: { timeout: 15_000, toHaveScreenshot: { animations: "disabled", caret: "hide", scale: "css" } },
  fullyParallel: true, // tests seed their own state; none depends on another's leftovers
  forbidOnly: CI, // a stray test.only fails CI instead of silently skipping the rest
  retries: CI ? 1 : 0, // a test that needs the retry twice in a month is rewritten or removed
  workers: CI ? 2 : undefined, // software WebGL is CPU-bound; 2 workers on a 4-core runner
  reportSlowTests: { max: 10, threshold: 60_000 },
  // "github" turns failures into annotations readable through the REST API; "blob" lets the shards be merged into one report.
  reporter: CI ? [["list"], ["github"], ["blob"]] : [["list"]],
  use: {
    ...devices["Desktop Chrome"],
    viewport: { width: 1440, height: 900 },
    // In CI only the retry of a failed test is traced. "retain-on-failure" records every test and throws the passing ones
    // away; with it the guide tests took 72 s instead of 47 s on one local run, and shards were reaching their 8-minute step.
    trace: CI ? "on-first-retry" : "retain-on-failure",
    screenshot: "only-on-failure",
    timezoneId: "Europe/Oslo",
    locale: "en-GB",
  },
  projects: [
    // Records nothing, so the cookie never lands in a trace, video or screenshot artifact.
    { name: "stack", testMatch: "setup/stack.setup.ts", use: { baseURL: FRONTEND, trace: "off", video: "off", screenshot: "off" } },
    { name: "scene", testMatch: "scene/**/*.spec.ts", testIgnore: "scene/no-webgl.spec.ts", grepInvert: /@slow|@visual/, ...PRE_MERGE },
    {
      name: "no-webgl",
      testMatch: "scene/no-webgl.spec.ts",
      ...PRE_MERGE,
      use: { ...PRE_MERGE.use, launchOptions: { args: ["--disable-webgl", "--disable-3d-apis"] } },
    },
    // No `stack` dependency: the inner tests build their own pages and need neither the backend nor the built app.
    { name: "selftest", testMatch: "selftest/*.spec.ts", timeout: 90_000, use: { baseURL: FRONTEND } },
    // S601-AC12: the slow-step gate's inner runs. Nightly (job nightly-server); no stack, like `selftest`.
    { name: "selftest-nightly", testMatch: "selftest/nightly/*.spec.ts", timeout: 90_000, use: { baseURL: FRONTEND } },
    { name: "journeys", testMatch: "journeys/**/*.spec.ts", timeout: 90_000, grepInvert: /@slow|@visual/, ...PRE_MERGE },
    {
      name: "phone",
      testMatch: "journeys/**/*.spec.ts",
      grep: /@phone/,
      grepInvert: /@slow/,
      timeout: 90_000,
      ...PRE_MERGE,
      use: { ...PRE_MERGE.use, viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true },
    },
    { name: "slow", testMatch: "journeys/**/*.spec.ts", grep: /@slow/, timeout: 600_000, ...PRE_MERGE },
    // S601-AC13: the nightly real-server leg's world timing (job nightly-server). Signed in like the pre-merge projects.
    { name: "timing", testMatch: "nightly/**/*.spec.ts", testIgnore: "selftest/**", grep: /@slow/, timeout: 300_000, ...PRE_MERGE },
    { name: "visual", testMatch: "visual/**/*.spec.ts", timeout: 120_000, ...PRE_MERGE },
    {
      // Read-only: the spec aborts every non-GET (S001-AC10). A phone screen, as Faiz's first look is on his phone.
      // SMOKE_EXPECTED_COMMIT is the merge commit's first 7 characters; smoke.yml sets both variables.
      name: "smoke",
      testMatch: "smoke/**/*.spec.ts",
      timeout: 90_000,
      retries: 0,
      // No retry here, so a failure's only trace is the first try's.
      use: { baseURL: process.env.SMOKE_BASE_URL, viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, trace: "retain-on-failure" },
    },
    {
      // Only when asked: PLAYTEST=1 npx playwright test --project=playtest. Output in playtest-out/ (gitignored).
      name: "playtest",
      testMatch: process.env.PLAYTEST ? "playtest/**/*.spec.ts" : "never-match-without-PLAYTEST",
      timeout: 300_000,
      retries: 0,
      use: { baseURL: process.env.PLAYTEST_URL ?? FRONTEND, trace: "off" },
    },
  ],
});
