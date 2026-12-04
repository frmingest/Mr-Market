import { expect, test as setup } from "@playwright/test";

/**
 * Runs once before every pre-merge project, so one broken stack is one clear failure.
 *
 * S001 has a frontend and no API, so this waits for the built page only (vite preview, E2E_FRONTEND_URL). When S401 adds
 * the backend, this step also waits for its /health. It only reads: GET and nothing else.
 * (The old setup, which switched demo mode on through the API, is parked in reuse-parts/frontend/e2e/setup/.)
 */
setup("the frontend answers", async ({ request, baseURL }) => {
  setup.setTimeout(120_000);
  await expect
    .poll(async () => (await request.get(`${baseURL}/`).catch(() => null))?.status(), {
      message: `the page answers on ${baseURL}/`,
      timeout: 90_000,
      intervals: [1_000],
    })
    .toBe(200);
});
