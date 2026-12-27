import { test as base, expect, type Locator, type Page, type TestInfo } from "@playwright/test";
import { sampleMarks } from "./marks";

/**
 * Shared Playwright fixtures for Mr Market (starter kit, handbook/06-quality). Copy to frontend/e2e/support/fixtures.ts
 * and import `test` and `expect` from here, never from "@playwright/test", in every pre-merge spec.
 *
 * What every test gets without asking:
 * - `problems`: page errors, console errors and API 5xx fail the test (from Aladdin frontend/e2e/support/guard.ts, now
 *   automatic, so nobody can forget the closing assert);
 * - a timeout rule: above 90 s only for tests tagged @slow (Aladdin's E2E job grew to 15 to 21 minutes partly through
 *   tests that raised their own timeout to 180, 240, 300 and 420 s);
 * - `taps`: a tap counter for the cold-load tap-count gate (target 2 or fewer for a place's main task).
 *
 * It relies on the app's test hook `window.__mm` (development and e2e builds only; the 3D Tech Lead owns it):
 *   ready: boolean                         true once the world has drawn its first settled frame
 *   stats(): { draws, triangles }          renderer.info of the last frame
 *   place: string                          the place's id
 *   position(): { x, z }                   the figure's spot, a read-only copy (there is no teleport: walk, then read it)
 *   height(): number | null                metres the figure's feet are above the ground (S311)
 *   activeLoops(): number                  running animation loops (must be 0 under reduced motion)
 *   towerCount(): number | null            towers drawn in the yard; null before the world answer (S302)
 *   models(): "loading" | "drawn" | "failed"   the yard's models (S303); loading until every mounted group is in
 *   view(): { yaw, pitch, distance } | null  the camera's view round the hero, radians and metres (S310); read-only
 *   resting(): boolean                     a phone draws at half rate because nothing moves (S312)
 *   cart(): string                         Mr Market's look id (S101): gloomy ... asleep, empty, unreachable, or none
 */

/** Known console noise. Each entry says why. Keep it short: an entry that hides a real problem is worse than a red test. */
const KNOWN_CONSOLE_NOISE: { match: RegExp; why: string }[] = [
  {
    match: /Failed to load resource: net::ERR_(BLOCKED_BY_CLIENT|NAME_NOT_RESOLVED|INTERNET_DISCONNECTED)/,
    why: "Outside requests (web fonts) cannot be reached from the CI runner. The app falls back to local fonts.",
  },
];

/** The demo-stack API origin; the self-tests reuse it so CI (localhost) and a local run (127.0.0.1) agree. */
export const API = (process.env.E2E_API_URL ?? "http://127.0.0.1:8000").replace(/\/$/, "");
const SLOW_LIMIT_MS = 90_000;
/** The nightly `visual` project keeps 120 s: screenshots of a software-rendered world are slower. */
const VISUAL_LIMIT_MS = 120_000;

type MmHook = {
  ready?: boolean;
  stats?: () => { draws: number; triangles: number } | null;
  position?: () => { x: number; z: number } | null;
  height?: () => number | null;
  activeLoops?: () => number | null;
  towerCount?: () => number | null;
  models?: () => string;
  view?: () => { yaw: number; pitch: number; distance: number } | null;
  cart?: () => string;
  card?: () => string;
  resting?: () => boolean;
};

export class Taps {
  private n = 0;
  private log: string[] = [];
  constructor(private page: Page, private info: TestInfo) {}

  /** Open a page from nothing (fresh context, nothing cached) and start counting at zero. */
  async coldLoad(url: string): Promise<void> {
    this.n = 0;
    this.log = [];
    await this.page.goto(url);
    await worldReady(this.page);
  }
  async click(target: Locator, why = ""): Promise<void> {
    await target.click();
    this.note(`click ${why}`);
  }
  async tap(target: Locator, why = ""): Promise<void> {
    await target.tap();
    this.note(`tap ${why}`);
  }
  async press(key: string, why = ""): Promise<void> {
    await this.page.keyboard.press(key);
    this.note(`key ${key} ${why}`);
  }
  get count(): number {
    return this.n;
  }
  /** The gate: the main task took at most `max` taps or key presses. Recorded in the report either way. */
  async expectAtMost(max: number, task: string): Promise<void> {
    this.info.annotations.push({ type: "taps", description: `${task}: ${this.n} (limit ${max})` });
    await this.info.attach(`taps-${task.replace(/\W+/g, "-")}.json`, {
      body: JSON.stringify({ task, taps: this.n, limit: max, steps: this.log }, null, 2),
      contentType: "application/json",
    });
    expect(this.n, `${task} took ${this.n} taps: ${this.log.join(", ")}`).toBeLessThanOrEqual(max);
  }
  private note(step: string) {
    this.n += 1;
    this.log.push(step.trim());
  }
}

/** Wait for the world, not for the clock: no waitForTimeout after a load. */
export async function worldReady(page: Page, timeout = 60_000): Promise<void> {
  await page.waitForFunction(() => (window as unknown as { __mm?: MmHook }).__mm?.ready === true, null, { timeout });
}

/** Draw calls and triangles of the last frame, read from the app's own renderer.info. */
export async function drawStats(page: Page): Promise<{ draws: number; triangles: number } | null> {
  return page.evaluate(() => (window as unknown as { __mm: Required<MmHook> }).__mm.stats());
}

/** The figure's spot, read from the hook. Null if the hook has none. */
export async function figureAt(page: Page): Promise<{ x: number; z: number } | null> {
  return page.evaluate(() => (window as unknown as { __mm: Required<MmHook> }).__mm.position());
}

/** Metres the figure's feet are above the ground (S311); null if the hook has no usable number. */
export async function heightOf(page: Page): Promise<number | null> {
  return page.evaluate(() => (window as unknown as { __mm: Required<MmHook> }).__mm.height());
}

/** Towers the yard drew (S302-AC11); null before the world answer arrives or before the hook is installed. */
export async function towerCount(page: Page): Promise<number | null> {
  return page.evaluate(() => (window as unknown as { __mm?: MmHook }).__mm?.towerCount?.() ?? null);
}

/** Mr Market's look id from the hook (S101); "none" before the answer or with no hook. */
export async function cartLook(page: Page): Promise<string> {
  return page.evaluate(() => (window as unknown as { __mm?: MmHook }).__mm?.cart?.() ?? "none");
}

/** The "What changed?" card from the hook (S105): "none", "open" or "answered"; "none" with no hook. */
export async function cardState(page: Page): Promise<string> {
  return page.evaluate(() => (window as unknown as { __mm?: MmHook }).__mm?.card?.() ?? "none");
}

/** The yard's models (S303-AC12): "loading", "drawn" or "failed"; null before the hook is installed. */
export async function modelsState(page: Page): Promise<string | null> {
  return page.evaluate(() => (window as unknown as { __mm?: MmHook }).__mm?.models?.() ?? null);
}

/** True while a phone draws at half rate because nothing moves (S312); null with no hook. */
export async function phoneRests(page: Page): Promise<boolean | null> {
  return page.evaluate(() => (window as unknown as { __mm?: MmHook }).__mm?.resting?.() ?? null);
}

/** The camera's view round the hero (S310): yaw and pitch in radians, distance in metres; null if unknown. */
export async function viewOf(page: Page): Promise<{ yaw: number; pitch: number; distance: number } | null> {
  return page.evaluate(() => (window as unknown as { __mm?: MmHook }).__mm?.view?.() ?? null);
}

/** Put a save in local storage before the app's scripts run (only when the key is missing, so a reload keeps it). */
export async function seedSave(page: Page, key: string, save: unknown): Promise<void> {
  await page.addInitScript(
    ([k, v]) => {
      if (localStorage.getItem(k) === null) localStorage.setItem(k, v);
    },
    [key, JSON.stringify(save)] as const,
  );
}

/**
 * MM_FAKE_API=1: answer /api/** from a fixture world file instead of the demo stack, for a laptop with no Postgres.
 * The file maps a path to its JSON body: { "/world": { ... } }; check_fixtures --write generates it from the sample town.
 * Any write gets 403, as demo mode does; an unknown path gets 404 and is reported. Aladdin's throw-away play specs each
 * wrote their own copy of such a stub (frontend/e2e/_play573.tmp.spec.ts and _playhall573.tmp.spec.ts carry the same map).
 * The backend CI job checks that this file equals what the backend's sample mode serves.
 */
const WORLD_FILE = new URL(`../../../fixtures/worlds/${process.env.MM_WORLD ?? "sample-town"}.json`, import.meta.url);

export const test = base.extend<{ problems: string[]; taps: Taps; fakeApi: void; noNights: void; noWhys: void; noStalls: void; noBooks: void; noBusinesses: void }>({
  fakeApi: [
    async ({ page }, use) => {
      if (process.env.MM_FAKE_API) {
        const { readFileSync } = await import("node:fs");
        const world: Record<string, unknown> = JSON.parse(readFileSync(WORLD_FILE, "utf8"));
        await page.route("**/api/**", (route) => {
          const req = route.request();
          const path = new URL(req.url()).pathname.replace(/^\/api/, "");
          if (req.method() !== "GET") return route.fulfill({ status: 403, json: { detail: "demo world: writes are refused" } });
          if (path === "/marks") return route.fulfill({ json: sampleMarks() }); // S112: asked in every town
          if (!(path in world)) return route.fulfill({ status: 404, json: { detail: `not in the fixture world: ${path}` } });
          return route.fulfill({ json: world[path] });
        });
      }
      await use();
    },
    { auto: true },
  ],
  /**
   * S105: a test that serves a "real" world talks to a server that would answer /api/what-changed too. The CI stack runs
   * in sample mode, where that route is a 404, so every test starts with the real server's answer when no night is
   * stored yet: no cards. A test that routes /api/what-changed itself wins, as its route is added later.
   */
  noNights: [
    // Asks for fakeApi first, so this route is added after its catch-all and wins.
    async ({ page, fakeApi }, use) => {
      void fakeApi;
      await page.route("**/api/what-changed**", (route) => route.fulfill({ json: { today: null, since: null, cards: [] } }));
      await use();
    },
    { auto: true },
  ],
  /** S104: the same for /api/whys, which a "real" world asks for: no why is pinned yet. A test's own route wins. */
  noWhys: [
    async ({ page, fakeApi }, use) => {
      void fakeApi;
      await page.route("**/api/whys", (route) => route.fulfill({ json: { whys: [] } }));
      await use();
    },
    { auto: true },
  ],
  /** S109: the same for /api/market, which a "real" world asks for: nothing is followed yet. A test's own route wins. */
  noStalls: [
    async ({ page, fakeApi }, use) => {
      void fakeApi;
      await page.route("**/api/market", (route) => route.fulfill({ json: { rules_version: "made up", as_of: null, followed: [] } }));
      await use();
    },
    { auto: true },
  ],
  /** S110: and for /api/library: no company held, so bare shelves. A test's own route wins. */
  noBooks: [
    async ({ page, fakeApi }, use) => {
      void fakeApi;
      await page.route("**/api/library", (route) => route.fulfill({ json: { companies: [] } }));
      await use();
    },
    { auto: true },
  ],
  /** S323: and for /api/businesses: none is known yet. A test's own route wins. */
  noBusinesses: [
    async ({ page, fakeApi }, use) => {
      void fakeApi;
      await page.route("**/api/businesses", (route) => route.fulfill({ json: { rules_version: "made up", as_of: "2026-12-27", companies: [] } }));
      await use();
    },
    { auto: true },
  ],
  problems: [
    async ({ page }, use, testInfo) => {
      const list: string[] = [];
      page.on("pageerror", (e) => list.push(`uncaught: ${e.message}`));
      page.on("console", (m) => {
        if (m.type() !== "error") return;
        if (KNOWN_CONSOLE_NOISE.some((k) => k.match.test(m.text()))) return;
        list.push(`console.error: ${m.text().slice(0, 200)}`);
      });
      page.on("response", (r) => {
        if (r.status() >= 500 && r.status() !== 503 && r.url().startsWith(API)) list.push(`${r.status()} ${r.request().method()} ${r.url()}`);
      });
      await use(list);
      const limit = testInfo.project.name === "visual" ? VISUAL_LIMIT_MS : SLOW_LIMIT_MS;
      if (testInfo.timeout > limit && !testInfo.tags.includes("@slow")) {
        throw new Error(`Timeout raised to ${testInfo.timeout / 1000} s (limit ${limit / 1000} s) without the @slow tag. Split the test or tag it @slow (nightly).`);
      }
      expect(list, "no page errors, console errors or API 5xx").toEqual([]);
    },
    { auto: true },
  ],
  taps: async ({ page }, use, testInfo) => {
    await use(new Taps(page, testInfo));
  },
});

export { expect };

/**
 * Makes the browser refuse the mouse capture (S310-AC3), so a left drag is what looks round. Headless Chromium grants
 * the capture but then reports no mouse movement, so a test that measures the look goes the refused way.
 */
export async function refusePointerLock(page: Page): Promise<void> {
  await page.addInitScript(() => {
    Element.prototype.requestPointerLock = function () {
      throw new Error("pointer lock refused by the test");
    };
  });
}
