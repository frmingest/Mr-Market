// S111-AC4, AC5 (shown), AC7, AC9: the groups by wall and the price lines, pure.
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import type { Storm } from "../api/storm";
import { shellWords } from "../data/words/shell";
import { stormWords as W } from "../data/words/storm";
import type { PriceLoad } from "./stormAsk";
import { GROUPS, stormView, wallGroup } from "./stormLogic";
import type { WorldLoad } from "./worldLoad";

const WALLS = ["basalt", "granite", "brick", "timber", "rotted", "not_applicable", "unsurveyed", "obsidian", null];
const towers = WALLS.map((value, i) => ({ id: `t${i}`, name: `Made Up ${i}`, wall: { value } }));
const world = (list: unknown[]) => ({ kind: "ready", world: { towers: list } }) as unknown as WorldLoad;
const priced = (id: string, price: string, after: string[]) => ({ id, currency: "COIN", price, as_of: "2026-12-01", after, reason: null });
const unpriced = (id: string) => ({ id, currency: null, price: null, as_of: null, after: null, reason: "no price stored" });
const storm: Storm = {
  rules_version: "storm_v1",
  as_of: "2026-12-01",
  falls: ["0.20", "0.35", "0.50"],
  towers: [priced("t0", "80.00", ["64.00", "52.00", "40.00"]), priced("t1", "12.345000", ["9.88", "8.02", "6.17"]), priced("t2", "0.07", ["0.0560", "0.0455", "0.0350"]), unpriced("t3"), priced("t4", "1234567.50", ["987654.00", "802468.88", "617283.75"])],
};
const ready: PriceLoad = { kind: "ok", storm };
const rowsOf = (fall: string, prices: PriceLoad = ready) => Object.fromEntries(stormView(world(towers), prices, fall).groups.flatMap((g) => g.rows.map((r) => [r.id, r.price])));
const spaced = (s: string | null | undefined) => s?.replace(/\u00a0/g, " ");

describe("S111-AC4: five groups by wall", () => {
  it("S111-AC4: every wall word has its group, and any other is nobody knows", () => {
    expect(WALLS.map((w) => wallGroup(w))).toEqual(["strong", "strong", "middling", "weak", "weak", "none", "unknown", "unknown", "unknown"]);
    for (const w of [undefined, "", "constructor", "__proto__", "Basalt"]) expect(wallGroup(w), String(w)).toBe("unknown");
  });
  it("S111-AC4: the names are the spec's", () => {
    expect(GROUPS.map((g) => W.groups[g])).toEqual(["Strong walls", "Middling walls", "Weak walls", "Nobody knows", "No walls"]);
  });
  it("S111-AC4: every tower is in one group, in the town's own order", () => {
    const view = stormView(world(towers), ready, "0.35");
    expect(view.groups.map((g) => [g.label, g.rows.map((r) => r.id)])).toEqual([
      ["Strong walls", ["t0", "t1"]],
      ["Middling walls", ["t2"]],
      ["Weak walls", ["t3", "t4"]],
      ["Nobody knows", ["t6", "t7", "t8"]],
      ["No walls", ["t5"]],
    ]);
  });
  it("S111-AC4: an empty group is not shown", () => {
    expect(stormView(world([towers[0]]), ready, "0.20").groups.map((g) => g.id)).toEqual(["strong"]);
  });
  it("S111-AC4: no fall chosen, no storm to read", () => {
    expect(stormView(world(towers), ready, null)).toEqual({ fall: null, groups: [], town: null, noPrices: false, practice: false });
  });
});

describe("S111-AC5: the price lines", () => {
  it('S111-AC5: "80.00 to 52.00 COIN" at 35%, the server\'s storm price as sent', () => {
    const r = rowsOf("0.35");
    expect(spaced(r.t0)).toBe("80.00 to 52.00 COIN");
    expect(spaced(r.t1)).toBe("12.345 to 8.02 COIN");
    expect(spaced(r.t2)).toBe("0.07 to 0.0455 COIN");
    expect(spaced(r.t4)).toBe("1 234 567.50 to 802 468.88 COIN");
    expect(spaced(rowsOf("0.20").t2)).toBe("0.07 to 0.0560 COIN");
    expect(spaced(rowsOf("0.50").t0)).toBe("80.00 to 40.00 COIN");
  });
  it('S111-AC5: unpriced, or not in the answer, says "no fresh price"', () => {
    const r = rowsOf("0.35");
    expect(r.t3).toBe("no fresh price");
    expect(r.t5).toBe("no fresh price");
  });
  it('S111-AC5: a price that cannot be read says "no fresh price", never a number', () => {
    const odd: Storm = { ...storm, towers: [priced("t0", "8e1", ["64.00", "52.00", "40.00"]), priced("t1", "80.00", ["x", "NaN", ""])] };
    const r = rowsOf("0.35", { kind: "ok", storm: odd });
    expect([r.t0, r.t1]).toEqual(["no fresh price", "no fresh price"]);
  });
});

describe("S111-AC7: no push, no score", () => {
  it("S111-AC7: the view holds names and price lines only: no total, rank or worth", () => {
    const view = stormView(world(towers), ready, "0.50");
    expect(Object.keys(view).sort()).toEqual(["fall", "groups", "noPrices", "practice", "town"]);
    for (const g of view.groups) {
      expect(Object.keys(g).sort()).toEqual(["id", "label", "rows"]);
      for (const row of g.rows) expect(Object.keys(row).sort()).toEqual(["id", "name", "price"]);
    }
    const src = ["./stormLogic.ts", "./useStorm.ts", "../api/storm.ts"].map((f) => readFileSync(new URL(f, import.meta.url), "utf8")).join("\n");
    expect(src).not.toMatch(/localStorage|sessionStorage|indexedDB|POST|PUT|DELETE|band|\.sort\(/);
  });
});

describe("S111-AC9: when the prices cannot be had", () => {
  it('S111-AC9: a failure keeps the groups, shows no price and says "No prices came"', () => {
    const view = stormView(world(towers), { kind: "failed" }, "0.35");
    expect(view.noPrices).toBe(true);
    expect(view.groups).toHaveLength(5);
    expect(view.groups.flatMap((g) => g.rows.map((r) => r.price))).toEqual(towers.map(() => null));
  });
  it("S111-AC9: while the answer is on its way nothing is claimed", () => {
    for (const kind of ["unasked", "loading"] as const) {
      const view = stormView(world(towers), { kind }, "0.35");
      expect(view.noPrices).toBe(false);
      expect(view.groups[0]!.rows[0]!.price).toBeNull();
    }
  });
  it('S111-AC9: no towers says "No towers yet"; a town that did not load is never called empty', () => {
    expect(stormView(world([]), ready, "0.35")).toMatchObject({ groups: [], town: "No towers yet" });
    expect(stormView({ kind: "failed" }, { kind: "failed" }, "0.35")).toMatchObject({ groups: [], town: shellWords.townFailed, noPrices: true });
    expect(stormView({ kind: "pending" }, ready, "0.35").town).toBeNull();
  });
  it("S111-AC9: a tower with no name is still listed", () => {
    expect(stormView(world([{ id: "x", wall: { value: null } }]), ready, "0.35").groups[0]!.rows[0]!.name).toBe("unknown");
  });
});
