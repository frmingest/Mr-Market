import { FAKE_API } from "../../playwright.auth";
import { expect, test } from "../support/fixtures";

/**
 * S601-AC14 (plan decision 8): the first @slow journey, nightly on the real server. One run, in one go: sign in, the world
 * answer opens, sign out, and the same session is then refused. It uses its own request context with no stored session,
 * so the shared signed-in state the `stack` project saved is never ended.
 *
 * Nothing is recorded: the login request carries the passphrase. A failed check names the step, never the value.
 */

test.use({ storageState: { cookies: [], origins: [] }, trace: "off", video: "off", screenshot: "off" });

test("S601-AC14: sign in, open the world answer, sign out", { tag: "@slow" }, async ({ playwright, baseURL }) => {
  test.skip(FAKE_API, "the mocked world has no login");
  const passphrase = process.env.TEST_OWNER_PASSPHRASE ?? "";
  expect(passphrase !== "", "TEST_OWNER_PASSPHRASE is set").toBe(true);
  const owner = await playwright.request.newContext({ baseURL, storageState: { cookies: [], origins: [] } });
  try {
    expect((await owner.get("/api/world")).status(), "before sign-in the world is refused").toBe(401);
    expect((await owner.post("/api/auth/login", { data: { passphrase } })).status(), "sign-in status").toBe(204);
    const world = await owner.get("/api/world");
    expect(world.status(), "the world answer after sign-in").toBe(200);
    const body = (await world.json()) as { mode?: string; towers?: unknown[] };
    expect(body.mode, "the demo stack serves the sample town").toBe("sample");
    expect(Array.isArray(body.towers) && body.towers.length > 0, "the world answer holds towers").toBe(true);
    expect((await owner.post("/api/auth/logout")).status(), "sign-out status").toBe(204);
    expect((await owner.get("/api/world")).status(), "after sign-out the world is refused").toBe(401);
  } finally {
    await owner.dispose();
  }
});
