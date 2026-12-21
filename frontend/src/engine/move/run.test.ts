// S310: Shift held runs at Aladdin's 11 m/s, from the first step, and stops on the first step after (plan decision 1).
import { describe, expect, it } from "vitest";
import { MAX_STEPS, MOVER_RADIUS, RUN_SPEED, STEP_S, WALK_SPEED, advanceMover, newMover, topSpeed, type Box } from "./mover";

const wall = (minX: number, maxX: number, minZ: number, maxZ: number): Box => ({ minX, maxX, minZ, maxZ });
const noBoxes: Box[] = [];
const speedOf = (m: ReturnType<typeof newMover>) => Math.hypot(m.vx, m.vz);
function run(m: ReturnType<typeof newMover>, wx: number, wz: number, dt: number, frames: number, boxes: Box[], speed: number) {
  for (let i = 0; i < frames; i++) advanceMover(m, wx, wz, dt, boxes, speed);
}

describe("S310 run", () => {
  it("S310-AC1: Shift gives 11 m/s from its first step, and letting it go walks at 6 on the next", () => {
    expect(topSpeed(false)).toBe(WALK_SPEED);
    expect(topSpeed(true)).toBe(RUN_SPEED);
    expect(RUN_SPEED).toBe(11);
    const m = newMover(0, 0);
    run(m, 1, 0, STEP_S, 30, noBoxes, topSpeed(false));
    advanceMover(m, 1, 0, STEP_S, noBoxes, topSpeed(true));
    expect(speedOf(m)).toBeCloseTo(11, 12);
    advanceMover(m, 1, 0, STEP_S, noBoxes, topSpeed(false));
    expect(speedOf(m)).toBeCloseTo(6, 12);
  });

  it("S310-AC1: a run stops on the first step without a wish", () => {
    const m = newMover(0, 0);
    run(m, 1, 0, STEP_S, 60, noBoxes, RUN_SPEED);
    const x = m.x;
    advanceMover(m, 0, 0, STEP_S, noBoxes, RUN_SPEED);
    expect(speedOf(m)).toBe(0);
    expect(m.x).toBe(x);
  });

  it("S310-AC1: a half stick with Shift runs at half of 11", () => {
    const m = newMover(0, 0);
    advanceMover(m, 0.5, 0, STEP_S, noBoxes, topSpeed(true));
    expect(speedOf(m)).toBeCloseTo(RUN_SPEED / 2, 12);
  });

  it("S310-AC1: a 0.4 m wall holds at 11 m/s, at every frame time and from both sides", () => {
    for (const dt of [1 / 60, 1 / 30, 1 / 144, 0.05, 0.5]) {
      const m = newMover(0, 0);
      run(m, 1, 0, dt, 600, [wall(5, 5.4, -50, 50)], RUN_SPEED);
      expect(m.x).toBeLessThanOrEqual(5 - MOVER_RADIUS + 1e-6);
      expect(m.x).toBeGreaterThan(5 - MOVER_RADIUS - 0.3);
      const b = newMover(8, 0);
      run(b, -1, 0, dt, 600, [wall(5, 5.4, -50, 50)], RUN_SPEED);
      expect(b.x).toBeGreaterThanOrEqual(5.4 + MOVER_RADIUS - 1e-6);
    }
  });

  it("S310-AC1: a run does not pass through or stick on a box, at most 3 steps a frame", () => {
    const box = wall(2, 3, -1, 1);
    const m = newMover(0, 0);
    let maxSteps = 0;
    for (let i = 0; i < 60; i++) maxSteps = Math.max(maxSteps, advanceMover(m, 1, 0, 0.1, [box], RUN_SPEED));
    expect(maxSteps).toBe(MAX_STEPS);
    expect(m.x).toBeLessThanOrEqual(2 - MOVER_RADIUS + 1e-6);
    run(m, -1, 0, STEP_S, 30, [box], RUN_SPEED);
    expect(m.x).toBeLessThan(2 - MOVER_RADIUS - 1);
  });
});
