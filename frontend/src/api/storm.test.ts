// S111-AC9: the storm prices' call: any bad or missing answer is a failure, never a price.
import { describe, expect, it } from "vitest";
import { fetchStorm, looksLikeStorm } from "./storm";

const good = {
  rules_version: "storm_v1",
  as_of: "2026-12-01",
  falls: ["0.20", "0.35", "0.50"],
  towers: [
    { id: "a", currency: "COIN", price: "80.00", as_of: "2026-12-01", after: ["64.00", "52.00", "40.00"], reason: null },
    { id: "b", currency: null, price: null, as_of: null, after: null, reason: "no price stored" },
  ],
};
const answering = (status: number, body: unknown) => (async () => new Response(JSON.stringify(body), { status })) as typeof fetch;

describe("S111-AC9: the storm prices", () => {
  it("S111-AC9: a good answer is read, asked for with the cookie only", async () => {
    const seen: unknown[] = [];
    const fetchFn = (async (url: unknown, init: unknown) => {
      seen.push(url, init);
      return new Response(JSON.stringify(good), { status: 200 });
    }) as typeof fetch;
    expect(await fetchStorm(fetchFn)).toEqual({ kind: "ok", storm: good });
    expect(seen[0]).toBe("/api/storm");
    expect(seen[1]).toMatchObject({ credentials: "same-origin", cache: "no-store" });
  });
  it("S111-AC9: 404, 500, 401, no answer and a bad body are all failures", async () => {
    for (const s of [401, 404, 500]) expect(await fetchStorm(answering(s, { error: "failed" }))).toEqual({ kind: "failed" });
    expect(await fetchStorm((async () => Promise.reject(new Error("off"))) as typeof fetch)).toEqual({ kind: "failed" });
    for (const body of [null, {}, { ...good, towers: null }, { ...good, falls: ["0.20"] }]) expect(await fetchStorm(answering(200, body))).toEqual({ kind: "failed" });
  });
  it("S111-AC9: a tower half priced is refused", () => {
    const t = good.towers[0]!;
    for (const bad of [{ ...t, id: 1 }, { ...t, after: ["64.00"] }, { ...t, after: ["64.00", 52, "40.00"] }, { ...t, price: null }, { ...t, currency: null }, null]) {
      expect(looksLikeStorm({ ...good, towers: [bad] }), JSON.stringify(bad)).toBe(false);
    }
  });
});
