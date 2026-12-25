import { describe, expect, it } from "vitest";
import type { Why } from "../api/whys";
import { colours } from "../engine/look/gameTokens";
import { clothGeometry, poleGeometry, sealAt, sealGeometry } from "./WhyMarks";
import { towerLayout } from "./towerLayout";
import { BAND, DOOR, PLINTH, SCAFFOLD } from "./towerShape";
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
      const paper = sealAt(m).z + SEAL.depth - SEAL.wax;
      const fog = m.id === "fog"; // its wall is unread: a scaffold stands round it
      expect(paper - m.z, m.id).toBeGreaterThan(fog ? SCAFFOLD.half + SCAFFOLD.pole / 2 : BAND.side / 2);
      expect(sealAt(m).z + b.max.z - m.front).toBeLessThan(0.1); // it never sticks far out over the path
    }
  });
  it("S108-AC2: it reads as cracked by its shape: two wax pieces with paper in the gap, under 2,000 triangles for 32", () => {
    const g = sealGeometry();
    const at = g.getAttribute("position");
    // The wax is what stands proud of the paper.
    const wax = Array.from({ length: at.count }, (_, i) => [at.getX(i), at.getY(i), at.getZ(i)] as const).filter(([, , z]) => Math.abs(z - SEAL.depth) < 1e-6);
    const top = (y: number) => wax.filter(([, v]) => Math.abs(v - y) < 1e-6).map(([x]) => x);
    const right = top(SEAL.radius - SEAL.slip).filter((x) => x > 0);
    const left = top(SEAL.radius + SEAL.slip).filter((x) => x < 0);
    expect(right.length * left.length).toBeGreaterThan(0);
    expect(Math.min(...right) - Math.max(...left)).toBeCloseTo(SEAL.gap, 6);
    // Round once the gap and the slip are taken away.
    const reach = (k: 0 | 1) => Math.max(...wax.map((p) => p[k])) - Math.min(...wax.map((p) => p[k]));
    expect(reach(0) - SEAL.gap).toBeCloseTo(2 * SEAL.radius, 6);
    expect(reach(1) - 2 * SEAL.slip).toBeCloseTo(2 * SEAL.radius, 6);
    expect(SEAL.paper.width / 2).toBeGreaterThan(SEAL.radius); // the paper is behind the whole gap and shows on both sides
    expect((at.count / 3) * 32).toBeLessThan(2000);
    expect(new Set(Array.from({ length: at.count }, (_, i) => g.getAttribute("color").getX(i).toFixed(4))).size).toBe(2);
  });
  it("3D rules 14 and 20: the wax is blue, never the flag's yellow, a coin's, red or green", () => {
    const [r, gr, b] = [1, 3, 5].map((i) => parseInt(colours.sealWax.slice(i, i + 2), 16)) as [number, number, number];
    expect(b).toBeGreaterThan(1.5 * Math.max(r, gr));
  });
  it("3D rule 14: the flag is yellow, never red or green", () => {
    const [r, g, b] = [1, 3, 5].map((i) => parseInt(colours.whyFlag.slice(i, i + 2), 16)) as [number, number, number];
    expect(Math.min(r, g)).toBeGreaterThan(2 * b);
    expect(g).toBeGreaterThan(0.7 * r);
  });
});
