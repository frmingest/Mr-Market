import { describe, expect, it } from "vitest";
import type { Why } from "../api/whys";
import { colours } from "../engine/look/gameTokens";
import { clothGeometry, poleGeometry } from "./WhyMarks";
import { towerLayout } from "./towerLayout";
import { SIZE_HEIGHTS, type SizeWord } from "./towerLooks";
import { CLOTH, POLE, markCounts, whyMarks } from "./whyMarks";
import { FAILED, OFF, UNREAD, readyWith } from "./whysLogic";

const why = (company: string) => ({ id: `w-${company}`, company, why: "a", wrong_if: "b", written_on: "2026-12-07" }) as Why;
const sizes = Object.keys(SIZE_HEIGHTS) as SizeWord[];
const placed = towerLayout([
  ...sizes.map((s) => ({ id: s, name: s, size: { value: s }, wall: { value: "granite" } })),
  { id: "fog", name: "fog", size: { value: "unknown", reason: "r" }, wall: { value: "unsurveyed", reason: "r" } },
]).placed;

describe("why marks", () => {
  it("S104-AC6: marks per tower, fog included: bare with no why, a flag with one", () => {
    const marks = whyMarks(placed, readyWith([why("great"), why("fog"), why("not-here")]));
    expect(marks.map((m) => [m.id, m.kind])).toEqual(placed.map((t) => [t.id, t.id === "great" || t.id === "fog" ? "flag" : "bare"]));
    expect(markCounts(marks)).toEqual({ poles: placed.length, flags: 2 });
  });
  it("S104-AC6: none while the whys are off, unread or failed", () => {
    for (const load of [OFF, UNREAD, FAILED]) {
      expect(whyMarks(placed, load)).toEqual([]);
      expect(markCounts(whyMarks(placed, load))).toBeNull();
    }
  });
  it("S104-AC6: a pole starts at its own tower's top, and is as long on every tower", () => {
    const marks = whyMarks(placed, readyWith([]));
    placed.forEach((t, i) => expect(marks[i]).toMatchObject({ x: t.x, y: t.height, z: t.z }));
    const g = poleGeometry();
    g.computeBoundingBox();
    expect(g.boundingBox!.max.y).toBeCloseTo(POLE.rise, 6);
    expect(g.boundingBox!.min.y).toBeCloseTo(-POLE.foot, 6); // one geometry for all, sunk into the crown band
  });
  it("S104-AC11: the flag is told by its shape, and its cloth stays over its own tower", () => {
    const pole = poleGeometry();
    const cloth = clothGeometry();
    pole.computeBoundingBox();
    cloth.computeBoundingBox();
    expect(CLOTH.width).toBeGreaterThan(8 * POLE.side);
    expect(cloth.boundingBox!.min.x).toBeCloseTo(pole.boundingBox!.max.x, 6);
    expect(cloth.boundingBox!.max.y).toBeCloseTo(pole.boundingBox!.max.y, 6);
    expect(cloth.boundingBox!.max.x).toBeLessThanOrEqual(0.8); // inside the 1.6 m footprint
  });
  it("3D rule 14: the flag is yellow, never red or green", () => {
    const [r, g, b] = [1, 3, 5].map((i) => parseInt(colours.whyFlag.slice(i, i + 2), 16)) as [number, number, number];
    expect(Math.min(r, g)).toBeGreaterThan(2 * b);
    expect(g).toBeGreaterThan(0.7 * r);
  });
});
