import { mkdirSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";
import { FAKE_API } from "../../playwright.auth";
import { expect, test } from "../support/fixtures";

/**
 * S601-AC13 (plan decision 7): the nightly real-server leg sends 100 signed-in GET /api/world, one after another, and
 * writes each duration in milliseconds to WORLD_TIMINGS_FILE. scripts/e2e_summary.py turns them into the p95 against
 * 300 ms, report only. Each duration is the server's own `Server-Timing: total;dur=` when it sends one, else the round
 * trip seen here. The cookie stays in Playwright's request context: never printed, never attached.
 *
 * Sample mode reads the town from a file, so this p95 misses database reads (plan, risk on AC13).
 */

const REQUESTS = 100;
const OUT = process.env.WORLD_TIMINGS_FILE ?? "test-results/world-ms.json";

function serverTotal(header: string | undefined): number | null {
  const m = header?.match(/(?:^|,)\s*total;dur=([0-9.]+)/);
  return m ? Number(m[1]) : null;
}

test("S601-AC13: 100 world requests give a p95 in the summary", { tag: "@slow" }, async ({ request }, testInfo) => {
  test.skip(FAKE_API, "the mocked world has no server to time");
  const samples: number[] = [];
  let fromServer = 0;
  for (let i = 0; i < REQUESTS; i += 1) {
    const start = performance.now();
    const res = await request.get("/api/world");
    const roundTrip = performance.now() - start;
    expect(res.status(), `request ${i + 1} of ${REQUESTS}`).toBe(200);
    await res.body();
    const server = serverTotal(res.headers()["server-timing"]);
    if (server !== null) fromServer += 1;
    samples.push(Math.round((server ?? roundTrip) * 10) / 10);
  }
  mkdirSync(dirname(OUT), { recursive: true });
  writeFileSync(OUT, JSON.stringify(samples));
  const source = fromServer === REQUESTS ? "server-timing" : fromServer === 0 ? "round trip" : "mixed";
  testInfo.annotations.push({ type: "world-timing", description: `${samples.length} requests, source: ${source}` });
  await testInfo.attach("world-ms.json", { body: JSON.stringify(samples), contentType: "application/json" });
  expect(samples).toHaveLength(REQUESTS);
});
