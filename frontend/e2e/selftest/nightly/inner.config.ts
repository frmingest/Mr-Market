import { defineConfig } from "@playwright/test";

/**
 * The inner run for the slow-step gate (S601-AC12). Never an outer project: `slow-gate.spec.ts` starts it with
 * `npx playwright test -c e2e/selftest/nightly/inner.config.ts --pass-with-no-tests --grep <tag>`, as the nightly slow
 * step does, and reads its exit code and output. It needs no browser, no server and no built page.
 */
export default defineConfig({
  testDir: ".",
  testMatch: "inner/*.inner.ts",
  outputDir: "../../../test-results/inner-slow/artifacts",
  timeout: 30_000,
  workers: 1,
  retries: 0,
  forbidOnly: false,
  reporter: [["list"], ["../../support/slowGate.ts"]],
  use: { trace: "off", screenshot: "off", video: "off" },
});
