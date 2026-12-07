import { mkdirSync } from "node:fs";
import { dirname } from "node:path";
import { expect, test as setup } from "@playwright/test";
import { AUTH_FILE, FAKE_API } from "../../playwright.auth";

/**
 * Runs once before every pre-merge project: waits for the stack, signs in through the real login (S601-AC11), checks one
 * signed-in GET /api/auth/me and saves the cookie jar to AUTH_FILE (gitignored; no artifact path covers it).
 *
 * The project records nothing (trace, video and screenshot are off in playwright.config.ts), and a failure prints the
 * status code only: never the passphrase, never the cookie. A failed sign-in is this one named failure, before any
 * browser test. It never skips the login: the server is the real one, in test mode with sample data.
 *
 * MM_FAKE_API=1 (the nightly and a local run with no server) has no login to sign in to: the fixture world is mocked, so
 * this only waits for the built page, as before.
 */
setup("the stack answers and the owner signs in", async ({ request, baseURL }) => {
  setup.setTimeout(120_000);
  const probe = FAKE_API ? "/" : "/health";
  await expect
    .poll(async () => (await request.get(`${baseURL}${probe}`).catch(() => null))?.status(), {
      message: `the stack answers on ${baseURL}${probe}`,
      timeout: 90_000,
      intervals: [1_000],
    })
    .toBe(200);
  if (FAKE_API) return;

  const passphrase = process.env.TEST_OWNER_PASSPHRASE ?? process.env.E2E_OWNER_PASSPHRASE;
  expect(passphrase, "TEST_OWNER_PASSPHRASE (or E2E_OWNER_PASSPHRASE) is set").toBeTruthy();
  const login = await request.post(`${baseURL}/api/auth/login`, { data: { passphrase } });
  expect(login.status(), "sign-in status").toBe(204);
  const me = await request.get(`${baseURL}/api/auth/me`);
  expect(me.status(), "signed-in /api/auth/me status").toBe(204);
  mkdirSync(dirname(AUTH_FILE), { recursive: true });
  await request.storageState({ path: AUTH_FILE });
});
