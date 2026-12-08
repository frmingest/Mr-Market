import { describe, expect, it } from "vitest";
import { advanceMover, MOVER_RADIUS, newMover, type MoverState } from "../engine/move/mover";
import { yardPlan } from "../places/practice-yard/plan";
import { yardBoxes } from "./colliders";

const plan = { size: 40, wall: { height: 1.2, thickness: 0.5 }, colliders: [{ x: -8, z: -6, w: 4, d: 3 }] };

describe("yardBoxes", () => {
  it("S301-AC2: a {x, z, w, d} box becomes {minX, maxX, minZ, maxZ}", () => {
    const boxes = yardBoxes(plan);
    expect(boxes[0]).toEqual({ minX: -10, maxX: -6, minZ: -7.5, maxZ: -4.5 });
  });
  it("S301-AC10: four perimeter walls from size and thickness, outside the walkable square", () => {
    const boxes = yardBoxes(plan);
    expect(boxes).toHaveLength(1 + 4);
    const walls = boxes.slice(1);
    // Every wall box touches the edge of the 40 m square from outside and none cuts into it.
    for (const w of walls) {
      const intersects = w.minX < 20 && w.maxX > -20 && w.minZ < 20 && w.maxZ > -20;
      expect(intersects).toBe(false);
    }
    expect(Math.min(...walls.map((w) => w.minX))).toBe(-20.5);
    expect(Math.max(...walls.map((w) => w.maxX))).toBe(20.5);
    expect(Math.min(...walls.map((w) => w.minZ))).toBe(-20.5);
    expect(Math.max(...walls.map((w) => w.maxZ))).toBe(20.5);
  });
  it("S301-AC10: the corners are closed: the walls overlap there", () => {
    const [n, s, w, e] = yardBoxes({ ...plan, colliders: [] });
    expect(n!.minX).toBeLessThan(w!.maxX);
    expect(s!.maxX).toBeGreaterThan(e!.minX);
  });
  it("S301-AC4: empty colliders give the four walls only", () => {
    expect(yardBoxes({ ...plan, colliders: [] })).toHaveLength(4);
  });
  it("S301-AC4: an unknown size, thickness or box refuses, never a yard with no walls", () => {
    expect(() => yardBoxes({ ...plan, size: Number.NaN })).toThrow();
    expect(() => yardBoxes({ ...plan, size: 0 })).toThrow();
    expect(() => yardBoxes({ ...plan, wall: { thickness: -1 } })).toThrow();
    expect(() => yardBoxes({ ...plan, colliders: [{ x: 0, z: 0, w: Number.NaN, d: 1 }] })).toThrow();
  });
  it("S301-AC4: it does not change the plan it is given", () => {
    const copy = JSON.stringify(yardPlan);
    yardBoxes(yardPlan);
    expect(JSON.stringify(yardPlan)).toBe(copy);
  });
});

function walk(s: MoverState, wx: number, wz: number, seconds: number, frameS = 1 / 60) {
  const boxes = yardBoxes(yardPlan);
  const frames = Math.round(seconds / frameS);
  for (let i = 0; i < frames; i++) advanceMover(s, wx, wz, frameS, boxes);
}

describe("the figure in the yard", () => {
  const half = yardPlan.size / 2 - MOVER_RADIUS;
  const cases: [string, number, number][] = [
    ["north", 0, -1],
    ["south", 0, 1],
    ["west", -1, 0],
    ["east", 1, 0],
  ];
  for (const [name, wx, wz] of cases) {
    it(`S301-AC10: walking into the ${name} wall stays inside`, () => {
      // Start on the clear lane through the middle, away from the two boxes.
      const s = newMover(0, 0);
      walk(s, wx, wz, 15);
      expect(Math.abs(s.x)).toBeLessThanOrEqual(half + 1e-6);
      expect(Math.abs(s.z)).toBeLessThanOrEqual(half + 1e-6);
      // It did reach the wall, not stop early.
      expect(Math.abs(wx !== 0 ? s.x : s.z)).toBeGreaterThan(half - 0.05);
    });
  }
  it("S301-AC10: a 0.5 s frame into the wall does not tunnel", () => {
    const s = newMover(0, 19);
    for (let i = 0; i < 30; i++) advanceMover(s, 0, 1, 0.5, yardBoxes(yardPlan));
    expect(s.z).toBeLessThanOrEqual(half + 1e-6);
  });
  it("S301-AC2: an arrow key (a wish toward -z) moves the spawn point", () => {
    const s = newMover(yardPlan.spawn.x, yardPlan.spawn.z);
    walk(s, 0, -1, 0.5);
    expect(s.z).toBeLessThan(yardPlan.spawn.z - 1.5);
  });
  it("S301-AC10: the spawn is clear of every box", () => {
    const s = newMover(yardPlan.spawn.x, yardPlan.spawn.z);
    walk(s, 0, 0, 0.1);
    expect(s.x).toBe(yardPlan.spawn.x);
    expect(s.z).toBe(yardPlan.spawn.z);
  });
});
