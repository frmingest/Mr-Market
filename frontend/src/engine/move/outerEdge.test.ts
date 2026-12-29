// S319-AC3: the round outer edge. He can walk only to the radius, sliding along it.
import { describe, expect, it } from "vitest";
import { MOVER_RADIUS, RUN_SPEED, STEP_S, advanceMover, newMover } from "./mover";
import { isFree, type Solid } from "./solids";

const EDGE: Solid[] = [{ kind: "edge", r: 104 }];
const LIMIT = 104 - MOVER_RADIUS;
const out = (m: { x: number; z: number }) => Math.hypot(m.x, m.z);

describe("S319 outer edge", () => {
  it("S319-AC3: a run stops at radius 104, at every frame time, and stands still there", () => {
    for (const dt of [1 / 144, 1 / 60, 1 / 30, 0.05, 0.5]) {
      const m = newMover(0, 100);
      for (let i = 0; i < 600; i++) advanceMover(m, 0, 1, dt, EDGE, RUN_SPEED);
      expect(out(m), `dt ${dt}`).toBeCloseTo(LIMIT, 9);
      expect(m.x).toBe(0);
      expect(Math.hypot(m.vx, m.vz)).toBeLessThan(1e-6);
    }
  });

  it("S319-AC3: pushing slantwise slides along the edge, never past it", () => {
    const m = newMover(0, 103);
    let last = 0;
    for (let i = 0; i < 600; i++) {
      advanceMover(m, 0.6, 0.8, STEP_S, EDGE, RUN_SPEED);
      expect(out(m)).toBeLessThanOrEqual(LIMIT + 1e-9);
      expect(m.x).toBeGreaterThanOrEqual(last);
      last = m.x;
    }
    expect(m.x).toBeGreaterThan(40);
  });

  it("S319-AC3: from the edge he walks straight back, and a spot past it is brought in", () => {
    const m = newMover(0, 200);
    advanceMover(m, 0, 0, STEP_S, EDGE);
    expect(out(m)).toBeCloseTo(LIMIT, 9);
    advanceMover(m, 0, -1, STEP_S, EDGE, RUN_SPEED);
    expect(m.z).toBeCloseTo(LIMIT - RUN_SPEED * STEP_S, 9);
  });

  it("S319-AC3: a jump does not clear the edge, and rises as on open ground", () => {
    const m = newMover(0, LIMIT);
    const open = newMover(0, 0);
    for (let i = 0; i < 45; i++) {
      advanceMover(m, 0, 1, STEP_S, EDGE, RUN_SPEED, i === 0);
      advanceMover(open, 0, 1, STEP_S, [], RUN_SPEED, i === 0);
      expect(m.y).toBe(open.y);
      expect(out(m)).toBeLessThanOrEqual(LIMIT + 1e-9);
    }
  });

  it("S319-AC3: free inside the edge, touching counts, beyond it is not free", () => {
    expect(isFree(0, 0, 1, EDGE)).toBe(true);
    expect(isFree(103, 0, 1, EDGE)).toBe(true);
    expect(isFree(103.1, 0, 1, EDGE)).toBe(false);
    expect(isFree(200, 0, 1, [])).toBe(true);
  });
});
