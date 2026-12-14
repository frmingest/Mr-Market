// S306: Shift held runs at 6 m/s with the mover's own weight (plan decision 1).
import { describe, expect, it } from "vitest";
import { MAX_STEPS, MOVER_RADIUS, RUN_SPEED, STEP_S, WALK_SPEED, advanceMover, newMover, topSpeed, type Box } from "./mover";

const wall = (minX: number, maxX: number, minZ: number, maxZ: number): Box => ({ minX, maxX, minZ, maxZ });
const noBoxes: Box[] = [];
const speedOf = (m: ReturnType<typeof newMover>) => Math.hypot(m.vx, m.vz);
function run(m: ReturnType<typeof newMover>, wx: number, wz: number, dt: number, frames: number, boxes: Box[], speed: number) {
  for (let i = 0; i < frames; i++) advanceMover(m, wx, wz, dt, boxes, speed);
}

describe("S306 run", () => {
  it("S306-AC1: Shift raises the top speed to 6 m/s within 0.25 s and back to 4 without stopping, never above 6", () => {
    expect(topSpeed(false)).toBe(WALK_SPEED);
    expect(topSpeed(true)).toBe(RUN_SPEED);
    expect(RUN_SPEED).toBe(6);
    const m = newMover(0, 0);
    run(m, 1, 0, STEP_S, 60, noBoxes, topSpeed(false));
    expect(speedOf(m)).toBeCloseTo(4, 9);
    let t = 0;
    let top = 0;
    while (speedOf(m) < 6 - 1e-9 && t < 1) {
      advanceMover(m, 1, 0, STEP_S, noBoxes, topSpeed(true));
      t += STEP_S;
    }
    expect(t).toBeLessThanOrEqual(0.25 + 1e-9);
    for (let i = 0; i < 120; i++) {
      advanceMover(m, 1, 0, STEP_S, noBoxes, topSpeed(true));
      top = Math.max(top, speedOf(m));
    }
    expect(top).toBeLessThanOrEqual(RUN_SPEED + 1e-9);
    t = 0;
    let least = Infinity;
    while (speedOf(m) > 4 + 1e-9 && t < 1) {
      advanceMover(m, 1, 0, STEP_S, noBoxes, topSpeed(false));
      least = Math.min(least, speedOf(m));
      t += STEP_S;
    }
    expect(t).toBeLessThanOrEqual(0.25 + 1e-9);
    expect(least).toBeGreaterThanOrEqual(4 - 1e-9);
    expect(speedOf(m)).toBeCloseTo(4, 9);
  });

  it("S306-AC1: a half stick with Shift runs at 1.5 times its walk", () => {
    const walk = newMover(0, 0);
    const runner = newMover(0, 0);
    run(walk, 0.5, 0, STEP_S, 120, noBoxes, topSpeed(false));
    run(runner, 0.5, 0, STEP_S, 120, noBoxes, topSpeed(true));
    expect(speedOf(runner) / speedOf(walk)).toBeCloseTo(1.5, 9);
  });

  it("S306-AC2: a run stops in 12 steps (0.2 s) within 0.6 m", () => {
    const m = newMover(0, 0);
    run(m, 1, 0, STEP_S, 60, noBoxes, RUN_SPEED);
    const x0 = m.x;
    let steps = 0;
    while (speedOf(m) > 0 && steps < 60) {
      advanceMover(m, 0, 0, STEP_S, noBoxes, RUN_SPEED);
      steps++;
    }
    expect(steps).toBeLessThanOrEqual(12);
    expect(m.x - x0).toBeLessThanOrEqual(0.6);
  });

  it("S306-AC2: S304-AC2's turn and across-speed hold at a run", () => {
    for (const [wx, wz] of [
      [0, 1],
      [0, -1],
      [-1, 0],
      [0.6, 0.8],
      [-0.6, -0.8],
    ]) {
      const m = newMover(0, 0);
      run(m, 1, 0, STEP_S, 60, noBoxes, RUN_SPEED);
      const target = Math.atan2(wx, wz);
      const off = () => Math.abs(Math.atan2(Math.sin(m.heading - target), Math.cos(m.heading - target)));
      let t = 0;
      let faced = Infinity;
      for (let i = 0; i < 60; i++) {
        advanceMover(m, wx, wz, STEP_S, noBoxes, RUN_SPEED);
        t += STEP_S;
        if (faced === Infinity && off() <= (10 * Math.PI) / 180) faced = t;
        if (t >= 0.15 - 1e-9) {
          const across = Math.abs(m.vx * Math.cos(m.heading) - m.vz * Math.sin(m.heading));
          expect(across).toBeLessThan(0.5);
        }
      }
      expect(faced).toBeLessThanOrEqual(0.15 + 1e-9);
    }
  });

  it("S306-AC2: a run does not pass through or stick on a box, at most 3 steps a frame", () => {
    const box = wall(1, 1.2, -5, 5);
    const m = newMover(0, 0);
    let maxSteps = 0;
    for (let i = 0; i < 60; i++) maxSteps = Math.max(maxSteps, advanceMover(m, 1, 0, 0.1, [box], RUN_SPEED));
    expect(maxSteps).toBeLessThanOrEqual(MAX_STEPS);
    expect(m.x).toBeLessThanOrEqual(1 - MOVER_RADIUS + 1e-6);
    run(m, -1, 0, STEP_S, 30, [box], RUN_SPEED);
    expect(m.x).toBeLessThan(0);
  });
});
