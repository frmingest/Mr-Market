import { describe, expect, it } from "vitest";
import { FRESH } from "./guide";
import { GUIDE_KEY, loadGuide, parseGuide, saveGuide, type GuideStorage } from "./guideStore";

function memory(seed: Record<string, string> = {}) {
  const data = new Map(Object.entries(seed));
  const writes: string[] = [];
  const store: GuideStorage = {
    getItem: (k) => data.get(k) ?? null,
    setItem: (k, v) => {
      writes.push(k);
      data.set(k, v);
    },
  };
  return { store, data, writes };
}
const blocked: GuideStorage = {
  getItem: () => {
    throw new Error("SecurityError");
  },
  setItem: () => {
    throw new Error("QuotaExceededError");
  },
};

describe("guide store", () => {
  it("S201-AC22: a good stored value comes back as written", () => {
    const raw = JSON.stringify({ v: 1, done: ["reach", "read"], skipped: false });
    expect(parseGuide(raw)).toEqual({ done: ["reach", "read"], skipped: false });
    expect(parseGuide(JSON.stringify({ v: 1, done: [], skipped: true }))).toEqual({ done: [], skipped: true });
  });
  it("S201-AC22: bad stored values start fresh", () => {
    const bad = [
      null, "", "not json", "null", "[]", "42", '"reach"',
      JSON.stringify({ v: 2, done: [], skipped: false }),
      JSON.stringify({ done: [], skipped: false }),
      JSON.stringify({ v: 1, done: ["reach", "dance"], skipped: false }),
      JSON.stringify({ v: 1, done: "reach", skipped: false }),
      JSON.stringify({ v: 1, done: [1], skipped: false }),
      JSON.stringify({ v: 1, done: [], skipped: "yes" }),
      JSON.stringify({ v: 1, done: ["reach", "reach"], skipped: false }),
    ];
    for (const raw of bad) expect(parseGuide(raw), String(raw)).toEqual(FRESH);
  });
  it("S201-AC22: save writes one key, mm.guide, and load reads it back", () => {
    const m = memory();
    saveGuide({ done: ["reach"], skipped: false }, () => m.store);
    expect(m.writes).toEqual([GUIDE_KEY]);
    expect(GUIDE_KEY).toBe("mm.guide");
    expect(JSON.parse(m.data.get(GUIDE_KEY)!)).toEqual({ v: 1, done: ["reach"], skipped: false });
    expect(loadGuide(() => m.store)).toEqual({ done: ["reach"], skipped: false });
  });
  it("S201-AC22: blocked storage starts fresh and throws nothing", () => {
    expect(loadGuide(() => blocked)).toEqual(FRESH);
    expect(() => saveGuide({ done: ["reach"], skipped: false }, () => blocked)).not.toThrow();
    const noStorage = () => {
      throw new Error("SecurityError: localStorage is not available");
    };
    expect(loadGuide(noStorage)).toEqual(FRESH);
    expect(() => saveGuide(FRESH, noStorage)).not.toThrow();
  });
});
