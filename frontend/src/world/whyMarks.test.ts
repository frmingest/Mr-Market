import { describe, expect, it } from "vitest";
import type { Why } from "../api/whys";
import { colours } from "../engine/look/gameTokens";
import { clothGeometry, poleGeometry, sealAt, sealGeometry } from "./WhyMarks";
import { towerLayout } from "./towerLayout";
import { BAND, DOOR, PLINTH } from "./towerShape";
import { SIZE_HEIGHTS, type SizeWord } from "./towerLooks";
import { CLOTH, POLE, SEAL, markCounts, whyMarks } from "./whyMarks";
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
    expect(markCounts(marks)).toEqual({ poles: placed.length, flags: 2, seals: 0 });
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
  it("S108-AC2: a seal only where due, fog towers included; none while the whys are off, unread or failed", () => {
    const due = (c: string, d: string | null) => ({ ...why(c), due: d }) as Why;
    const marks = whyMarks(placed, readyWith([due("great", "six"), due("fog", "twelve"), due("small", null), why("tiny"), due("medium", "nine")]));
    expect(marks.filter((m) => m.seal).map((m) => m.id).sort()).toEqual(["fog", "great"]);
    expect(markCounts(marks)).toMatchObject({ seals: 2 });
    for (const load of [OFF, UNREAD, FAILED]) expect(whyMarks(placed, load).some((m) => m.seal)).toBe(false);
  });
  it("S108-AC2: the seal hangs on the south face, over the door, under every top, and nothing hides it", () => {
    const g = sealGeometry();
    g.computeBoundingBox();
    const b = g.boundingBox!;
    expect(SEAL.height + b.min.y).toBeGreaterThan(PLINTH.height + DOOR.height);
    for (const m of whyMarks(placed, readyWith([]))) {
      expect(SEAL.height + b.max.y, m.id).toBeLessThan(m.y);
      const front = sealAt(m).z + b.max.z;
      expect(front).toBeGreaterThan(m.front); // the haze of a fog tower is as wide as its footprint
      expect(front - m.z).toBeGreaterThan(BAND.side / 2);
      expect(front - m.front).toBeLessThan(0.05); // it never sticks out past the tower's own box
    }
  });
  it("S108-AC2: it reads as cracked by its shape: two pieces, a gap no point lies in, about 1,500 triangles for 32", () => {
    const at = sealGeometry().getAttribute("position");
    const xs = Array.from({ length: at.count }, (_, i) => [at.getX(i), at.getY(i)] as const);
    // The zigzag runs through (0.05, r/3) and (-0.05, -r/3): at the top and foot the pieces are a clear gap apart.
    const right = xs.filter(([x, y]) => Math.abs(y - SEAL.radius + SEAL.slip) < 1e-6 && x > 0);
    const left = xs.filter(([x, y]) => Math.abs(y - SEAL.radius - SEAL.slip) < 1e-6 && x < 0);
    expect(right.length * left.length).toBeGreaterThan(0);
    expect(Math.min(...right.map(([x]) => x)) - Math.max(...left.map(([x]) => x))).toBeCloseTo(SEAL.gap, 6);
    expect((at.count / 3) * 32).toBeLessThanOrEqual(1700);
  });
  it("3D rule 14: the flag is yellow, never red or green", () => {
    const [r, g, b] = [1, 3, 5].map((i) => parseInt(colours.whyFlag.slice(i, i + 2), 16)) as [number, number, number];
    expect(Math.min(r, g)).toBeGreaterThan(2 * b);
    expect(g).toBeGreaterThan(0.7 * r);
  });
});
