import { defineConfig, devices } from "@playwright/test";

/**
 * The inner run for the fixture self-tests (S601-AC5, S601-AC8). It is never an outer project: `fixtures-bite.spec.ts`
 * starts it once with `npx playwright test -c e2e/selftest/inner.config.ts` and reads the JSON it writes.
 * The inner tests fail on purpose (the fixtures must bite), so no CI step runs this file by itself.
 * It needs no demo stack, no backend and no built page: every page is made inside the test.
 */
export default defineConfig({
  testDir: ".",
  testMatch: "inner/*.inner.ts",
  outputDir: "../../test-results/inner/artifacts",
  timeout: 30_000,
  fullyParallel: false,
  workers: 1,
  retries: 0, // a retry would hide a flaky bite
  forbidOnly: false,
  reporter: [["json", { outputFile: "../../test-results/inner/report.json" }]],
  use: { trace: "off", screenshot: "off", video: "off", timezoneId: "Europe/Oslo", locale: "en-GB" },
  projects: [
    { name: "desktop", use: { ...devices["Desktop Chrome"], viewport: { width: 1440, height: 900 } } },
    {
      name: "phone",
      use: { ...devices["Desktop Chrome"], viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true },
    },
  ],
});
