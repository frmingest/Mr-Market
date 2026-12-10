import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import type { WorldState } from "../api/world";
import { townPlain, towerPlainLine } from "./townPlainLogic";

const sample: WorldState = JSON.parse(
  readFileSync(new URL("../../../fixtures/worlds/sample-town.json", import.meta.url), "utf8"),
)["/world"];

const tower = (size: string | null, wall: string | null, sr?: string, wr?: string) => ({
  id: "t",
  name: "Test Co",
  size: { value: size, reason: sr },
  wall: { value: wall, reason: wr },
});

describe("townPlainLogic", () => {
  it("S302-AC8: one line per tower, in the answer's order", () => {
    const v = townPlain({ kind: "ready", world: sample });
    expect(v.rows).toHaveLength(sample.towers.length);
    sample.towers.forEach((t, i) => expect(v.rows[i]).toContain(t.name));
    expect(v.showEmpty).toBe(false);
    expect(v.line).toBeNull();
  });

  it("S302-AC8: a known tower says its size, wall and the answer's reasons", () => {
    expect(towerPlainLine(tower("great", "basalt", "big share", "cash covers debt"))).toBe(
      "Test Co. Size: great (big share). Wall: basalt (cash covers debt).",
    );
  });

  it("S302-AC8: an unknown fact says unknown with its reason, never a size or wall", () => {
    expect(towerPlainLine(tower("unknown", "unsurveyed", "no price stored", "net debt not stored"))).toBe(
      "Test Co. Size: unknown (no price stored). Wall: unknown (net debt not stored).",
    );
    expect(towerPlainLine(tower(null, null))).toBe("Test Co. Size: unknown. Wall: unknown.");
  });

  it("S302-AC8: a word the browser does not know is unknown, not passed through", () => {
    expect(towerPlainLine(tower("enormous", "marble", "r1", "r2"))).toBe("Test Co. Size: unknown (r1). Wall: unknown (r2).");
  });

  it("S302-AC8: a wall that does not apply reads as plain words", () => {
    expect(towerPlainLine(tower("small", "not_applicable", undefined, "fund"))).toContain("Wall: not applicable (fund).");
  });

  it("S302-AC8: every unknown in the sample town shows its reason in the line", () => {
    const v = townPlain({ kind: "ready", world: sample });
    sample.towers.forEach((t, i) => {
      const unknown = !(t.size.value && t.size.value !== "unknown") || t.wall.value === "unsurveyed";
      if (unknown) expect(v.rows[i]).toContain("unknown");
      for (const f of [t.size, t.wall]) if (f.reason) expect(v.rows[i]).toContain(f.reason);
    });
  });

  it("S302-AC8: with no towers, Nothing here yet stays and the answer's note shows", () => {
    expect(townPlain({ kind: "ready", world: { ...sample, towers: [], note: "No holdings yet." } })).toEqual({
      rows: [],
      line: "No holdings yet.",
      showEmpty: true,
    });
  });

  it("S302-AC8: every tower is listed past the yard's 32", () => {
    const towers = Array.from({ length: 35 }, (_, i) => ({ ...sample.towers[i % sample.towers.length]!, id: `X${i}` }));
    expect(townPlain({ kind: "ready", world: { ...sample, towers } }).rows).toHaveLength(35);
  });

  it("S302-AC6: a failed answer is one plain line and no tower", () => {
    expect(townPlain({ kind: "failed" })).toEqual({ rows: [], line: "The town could not be fetched", showEmpty: false });
  });

  it("S302-AC6: pending and the page with no answer list nothing and keep the empty line", () => {
    expect(townPlain({ kind: "pending" })).toEqual({ rows: [], line: null, showEmpty: true });
    expect(townPlain(null)).toEqual({ rows: [], line: null, showEmpty: true });
  });

  it("S302-AC8: a missing name says unknown, and a $ in a name or reason is kept as written", () => {
    const line = towerPlainLine({ ...tower("great", "basalt", "share $& of $1", "ok"), name: "" });
    expect(line.startsWith("unknown.")).toBe(true);
    expect(line).toContain("share $& of $1");
    expect(towerPlainLine({ ...tower("small", "brick"), name: "A $& B" }).startsWith("A $& B.")).toBe(true);
  });
});
