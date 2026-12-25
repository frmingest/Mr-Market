// S112-AC9: an answer that is not whole is a failure, never a ring or a raven.
import { describe, expect, it } from "vitest";
import { fetchMarks, looksLikeMarks } from "./marks";

const known = { tier: "strong", good_years: 5, years: 5, hurdle: "0.10", reason: null, year_end: "2025-12-31" };
const unknown = { tier: "unknown", good_years: null, years: null, hurdle: null, reason: "no_report", year_end: null };
const answer = (returns: unknown, report: unknown = null) => ({ rules_version: "returns_record_v1", as_of: "2026-12-01", towers: [{ id: "a", report, returns }] });
const reply = (status: number, body: unknown) => (async () => ({ status, json: async () => body })) as unknown as typeof fetch;

describe("the marks answer", () => {
  it("S112-AC9: a whole answer is taken as sent", () => {
    for (const r of [known, unknown, { ...unknown, tier: "not_applicable", reason: "bank" }]) expect(looksLikeMarks(answer(r))).toBe(true);
    expect(looksLikeMarks(answer(known, { published_on: "2026-11-20", new: true }))).toBe(true);
    expect(looksLikeMarks({ ...answer(known), towers: [] })).toBe(true);
  });
  it("S112-AC9: a number missing, an unknown word or a reason with a number is refused whole", () => {
    for (const r of [
      { ...known, good_years: null },
      { ...known, good_years: 6 },
      { ...known, hurdle: "ten" },
      { ...known, reason: "bank" },
      { ...known, tier: "great" },
      { ...unknown, good_years: 0 },
      { ...unknown, reason: null },
      { ...unknown, reason: "made up" },
      { ...unknown, reason: "bank" },
      { ...unknown, tier: "not_applicable" },
      null,
    ])
      expect(looksLikeMarks(answer(r)), JSON.stringify(r)).toBe(false);
    for (const bad of [null, {}, { towers: {} }, answer(known, { published_on: 3, new: true }), answer(known, { published_on: "2026-11-20" })]) expect(looksLikeMarks(bad)).toBe(false);
  });
  it("S112-AC9: any status but 200, a broken body or no network is a failure", async () => {
    expect((await fetchMarks(reply(200, answer(known)))).kind).toBe("ready");
    for (const status of [204, 401, 404, 500]) expect((await fetchMarks(reply(status, answer(known)))).kind).toBe("failed");
    expect((await fetchMarks(reply(200, {}))).kind).toBe("failed");
    expect((await fetchMarks((async () => Promise.reject(new Error("offline"))) as typeof fetch)).kind).toBe("failed");
  });
});
