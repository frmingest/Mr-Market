import { describe, expect, it } from "vitest";
import { budgetVerdict, readBudgets } from "./budgets";
import raw from "../../../perf/budgets.json";

const tier = (d: number, p: number) => ({ desktop: d, phone: p });
const entry = () => ({ draws: tier(150, 100), triangles: tier(200000, 100000), bytes: tier(3145728, 2097152) });
const file = (places: unknown) => ({ version: 1, refReport: "headless", places: { yard: places } });

describe("budgetVerdict", () => {
  it("S301-AC4: at or under the limit is ok", () => {
    expect(budgetVerdict(150, 150, 1.5)).toBe("ok");
    expect(budgetVerdict(0, 150, 1.5)).toBe("ok");
  });
  it("S301-AC4: over the limit, up to blockAbove times it, is report only", () => {
    expect(budgetVerdict(151, 150, 1.5)).toBe("report");
    expect(budgetVerdict(225, 150, 1.5)).toBe("report");
  });
  it("S301-AC4: above blockAbove times the limit blocks", () => {
    expect(budgetVerdict(226, 150, 1.5)).toBe("block");
  });
  it("S301-AC4: an unknown count is unknown, never ok", () => {
    expect(budgetVerdict(null, 150, 1.5)).toBe("unknown");
    expect(budgetVerdict(undefined, 150, 1.5)).toBe("unknown");
    expect(budgetVerdict(Number.NaN, 150, 1.5)).toBe("unknown");
  });
  it("S301-AC4: a zero limit with any count blocks, zero with zero is ok", () => {
    expect(budgetVerdict(0, 0, 1.5)).toBe("ok");
    expect(budgetVerdict(1, 0, 1.5)).toBe("block");
  });
  it("S301-AC4: a bad limit or blockAbove throws", () => {
    expect(() => budgetVerdict(1, -1, 1.5)).toThrow();
    expect(() => budgetVerdict(1, 10, 0.9)).toThrow();
    expect(() => budgetVerdict(1, Number.NaN, 1.5)).toThrow();
  });
});

describe("readBudgets", () => {
  it("S301-AC4: the real budget file reads, blockAbove is 1.5 per place", () => {
    const b = readBudgets(raw);
    expect(Object.keys(b.places)).toContain("practice-yard");
    for (const p of Object.values(b.places)) expect(p.blockAbove).toBe(1.5);
  });
  it("S301-AC4: the Book's entry is zeros", () => {
    const book = readBudgets(raw).places["book"];
    for (const k of ["draws", "triangles", "bytes"] as const) expect(book[k]).toEqual({ desktop: 0, phone: 0 });
  });
  it("S301-AC4: a missing tier fails", () => {
    const e = entry() as Record<string, unknown>;
    e.draws = { desktop: 150 };
    expect(() => readBudgets(file({ ...e, blockAbove: 1.5 }))).toThrow(/draws/);
  });
  it("S301-AC4: a missing metric fails", () => {
    const e = entry() as Record<string, unknown>;
    delete e.bytes;
    expect(() => readBudgets(file({ ...e, blockAbove: 1.5 }))).toThrow(/bytes/);
  });
  it("S301-AC4: a negative, text or NaN value fails", () => {
    for (const bad of [-1, "150", Number.NaN, null]) {
      const e = { ...entry(), draws: tier(bad as number, 100), blockAbove: 1.5 };
      expect(() => readBudgets(file(e))).toThrow();
    }
  });
  it("S301-AC4: a missing or low blockAbove fails", () => {
    expect(() => readBudgets(file(entry()))).toThrow(/blockAbove/);
    expect(() => readBudgets(file({ ...entry(), blockAbove: 0.9 }))).toThrow(/blockAbove/);
  });
  it("S301-AC4: empty input, wrong version and no places fail", () => {
    expect(() => readBudgets(null)).toThrow();
    expect(() => readBudgets({})).toThrow();
    expect(() => readBudgets({ version: 2, places: {} })).toThrow(/version/);
    expect(() => readBudgets({ version: 1, places: [] })).toThrow(/places/);
  });
  it("S301-AC4: a well-formed entry reads", () => {
    expect(readBudgets(file({ ...entry(), blockAbove: 1.5 })).places.yard.draws.phone).toBe(100);
  });
});
