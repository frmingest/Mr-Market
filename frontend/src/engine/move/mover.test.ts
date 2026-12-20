import { describe, expect, it } from "vitest";
import { MAX_STEPS, MOVER_RADIUS, STEP_S, TURN_SHARE, WALK_SPEED, advanceMover, newMover, turnToward, type Box } from "./mover";

const wall = (minX: number, maxX: number, minZ: number, maxZ: number): Box => ({ minX, maxX, minZ, maxZ });
const noBoxes: Box[] = [];

/** Drops the whole run of frames of `dt` seconds. */
function run(
  m: ReturnType<typeof newMover>,
  wx: number,
  wz: number,
  dt: number,
  frames: number,
  boxes: Box[],
  speed?: number,
) {
  for (let i = 0; i < frames; i++) advanceMover(m, wx, wz, dt, boxes, speed);
}

const speedOf = (m: ReturnType<typeof newMover>) => Math.hypot(m.vx, m.vz);

describe("mover", () => {
  it("S301-AC2: walks WALK_SPEED metres each second of 60 Hz frames", () => {
    const m = newMover(0, 0);
    run(m, 1, 0, 1 / 60, 60, noBoxes);
    const x = m.x;
    run(m, 1, 0, 1 / 60, 60, noBoxes);
    expect(m.x - x).toBeCloseTo(WALK_SPEED, 3);
    expect(m.z).toBeCloseTo(0, 6);
  });

  it("S301-AC2: the same walk at 144 Hz and at 30 Hz lands in the same place", () => {
    const a = newMover(0, 0);
    const b = newMover(0, 0);
    run(a, 0, 1, 1 / 144, 144, noBoxes);
    run(b, 0, 1, 1 / 30, 30, noBoxes);
    expect(a.z).toBeCloseTo(WALK_SPEED, 1);
    expect(Math.abs(a.z - b.z)).toBeLessThan(0.1);
  });

  it("S301-AC2: no wish does not move and does not turn", () => {
    const m = newMover(2, 3);
    m.heading = 1;
    run(m, 0, 0, 1 / 60, 30, noBoxes);
    expect(m.x).toBe(2);
    expect(m.z).toBe(3);
    expect(m.heading).toBe(1);
  });

  it("S301-AC2: a half-strength stick walks at half speed", () => {
    const m = newMover(0, 0);
    run(m, 0.5, 0, 1 / 60, 60, noBoxes);
    const x = m.x;
    run(m, 0.5, 0, 1 / 60, 60, noBoxes);
    expect(m.x - x).toBeCloseTo(WALK_SPEED / 2, 3);
  });

  it("S301-AC2: a wish stronger than 1 is capped at walking speed", () => {
    const m = newMover(0, 0);
    run(m, 3, 4, 1 / 60, 60, noBoxes);
    expect(speedOf(m)).toBeCloseTo(WALK_SPEED, 6);
  });

  it("S301-AC2: heading eases toward the walk, it does not snap", () => {
    const m = newMover(0, 0);
    m.heading = 0;
    advanceMover(m, 1, 0, STEP_S, noBoxes);
    const target = Math.PI / 2;
    expect(m.heading).toBeGreaterThan(0);
    expect(m.heading).toBeLessThan(target);
    run(m, 1, 0, 1 / 60, 120, noBoxes);
    expect(m.heading).toBeCloseTo(target, 2);
  });

  it("S301-AC2: heading turns the short way round", () => {
    expect(turnToward(3, -3, 0.2)).toBeGreaterThan(3);
    expect(turnToward(-3, 3, 0.2)).toBeLessThan(-3);
    expect(turnToward(1, 1, 0.2)).toBe(1);
    expect(turnToward(0, 1, 0)).toBe(0);
    expect(turnToward(0, 1, Number.NaN)).toBe(0);
    expect(turnToward(0, 1, 5)).toBe(1);
  });

  it("S301-AC10: the corner slides along the wall, never through", () => {
    const m = newMover(0, 0);
    const boxes = [wall(2, 2.4, -10, 10)];
    run(m, 1, 1, 1 / 60, 120, boxes);
    expect(m.x).toBeLessThanOrEqual(2 - MOVER_RADIUS + 1e-6);
    expect(m.z).toBeGreaterThan(4);
  });

  it("S301-AC10: a concave corner holds the figure, no pass, no jitter", () => {
    const m = newMover(0, 0);
    const boxes = [wall(2, 2.4, -10, 10), wall(-10, 10, 2, 2.4)];
    run(m, 1, 1, 1 / 60, 240, boxes);
    const x = m.x;
    const z = m.z;
    expect(x).toBeLessThanOrEqual(2 - MOVER_RADIUS + 1e-6);
    expect(z).toBeLessThanOrEqual(2 - MOVER_RADIUS + 1e-6);
    run(m, 1, 1, 1 / 60, 10, boxes);
    expect(Math.abs(m.x - x)).toBeLessThan(1e-3);
    expect(Math.abs(m.z - z)).toBeLessThan(1e-3);
  });

  it("S301-AC10: a convex box corner is rounded, not caught", () => {
    const m = newMover(0, 1.2);
    const boxes = [wall(2, 3, 0, 1)];
    run(m, 1, 0, 1 / 60, 240, boxes);
    // pushed off the corner by the circle, then free to pass on
    expect(m.x).toBeGreaterThan(3 + MOVER_RADIUS);
  });

  it("S301-AC10: a 0.4 m wall at 11 m/s holds", () => {
    const boxes = [wall(5, 5.4, -50, 50)];
    for (const dt of [1 / 60, 1 / 30, 1 / 144, 0.05]) {
      const m = newMover(0, 0);
      run(m, 1, 0, dt, 600, boxes, 11);
      expect(m.x).toBeLessThanOrEqual(5 - MOVER_RADIUS + 1e-6);
      expect(m.x).toBeGreaterThan(5 - MOVER_RADIUS - 0.3);
    }
  });

  it("S301-AC10: a 0.4 m wall at 11 m/s holds from the far side too", () => {
    const boxes = [wall(5, 5.4, -50, 50)];
    const m = newMover(8, 0);
    run(m, -1, 0, 1 / 60, 600, boxes, 11);
    expect(m.x).toBeGreaterThanOrEqual(5.4 + MOVER_RADIUS - 1e-6);
  });

  it("S301-AC10: a diagonal run at 11 m/s into a wall slides, not tunnels", () => {
    const boxes = [wall(-50, 50, 5, 5.4)];
    const m = newMover(0, 0);
    run(m, 0.6, 0.8, 1 / 60, 300, boxes, 11);
    expect(m.z).toBeLessThanOrEqual(5 - MOVER_RADIUS + 1e-6);
    expect(m.x).toBeGreaterThan(10);
  });

  it("S301-AC10: one 0.5 s frame runs 3 steps and drops the rest", () => {
    const m = newMover(0, 0);
    const steps = advanceMover(m, 1, 0, 0.5, noBoxes, WALK_SPEED);
    expect(steps).toBe(MAX_STEPS);
    expect(m.x).toBeCloseTo(WALK_SPEED * STEP_S * MAX_STEPS, 6);
    // dropped time is not owed: the next small frame runs no more than its own share
    const next = advanceMover(m, 1, 0, STEP_S, noBoxes, WALK_SPEED);
    expect(next).toBe(1);
  });

  it("S301-AC10: one 0.5 s frame against a thin wall at 11 m/s holds", () => {
    const m = newMover(4.5, 0);
    advanceMover(m, 1, 0, 0.5, [wall(5, 5.4, -5, 5)], 11);
    expect(m.x).toBeLessThanOrEqual(5 - MOVER_RADIUS + 1e-6);
  });

  it("S301-AC10: a frame shorter than a step carries over and runs later", () => {
    const m = newMover(0, 0);
    expect(advanceMover(m, 1, 0, STEP_S / 2, noBoxes)).toBe(0);
    expect(advanceMover(m, 1, 0, STEP_S / 2, noBoxes)).toBe(1);
  });

  it("S301-AC10: zero, negative and non-finite frame times run nothing", () => {
    const m = newMover(1, 1);
    for (const dt of [0, -1, Number.NaN, Number.POSITIVE_INFINITY]) {
      expect(advanceMover(m, 1, 0, dt, noBoxes)).toBe(0);
    }
    expect(m.x).toBe(1);
  });

  it("S301-AC10: a non-finite wish does not move the figure", () => {
    const m = newMover(1, 1);
    advanceMover(m, Number.NaN, 0, 0.1, noBoxes);
    expect(m.x).toBe(1);
    expect(m.z).toBe(1);
  });

  it("S301-AC10: a figure that starts inside a box is pushed out", () => {
    const m = newMover(5.1, 0);
    advanceMover(m, 0, 0, STEP_S, [wall(5, 5.4, -5, 5)]);
    const clear = m.x <= 5 - MOVER_RADIUS + 1e-6 || m.x >= 5.4 + MOVER_RADIUS - 1e-6;
    expect(clear).toBe(true);
  });

  it("S301-AC10: advancing allocates no new state object", () => {
    const m = newMover(0, 0);
    const keys = Object.keys(m).sort().join();
    run(m, 1, 0, 0.1, 10, noBoxes);
    expect(Object.keys(m).sort().join()).toBe(keys);
  });

  it("S310-AC1: 6 m/s from the first step and 0 on the first step after", () => {
    expect(WALK_SPEED).toBe(6);
    const m = newMover(0, 0);
    expect(advanceMover(m, 0, -1, STEP_S, noBoxes)).toBe(1);
    expect(speedOf(m)).toBeCloseTo(6, 12);
    expect(m.z).toBeCloseTo(-6 * STEP_S, 12);
    run(m, 0, -1, STEP_S, 59, noBoxes);
    expect(m.z).toBeCloseTo(-6, 9);
    const z = m.z;
    advanceMover(m, 0, 0, STEP_S, noBoxes);
    expect(speedOf(m)).toBe(0);
    expect(m.z).toBe(z);
  });

  it("S310-AC1: a diagonal is no faster", () => {
    const m = newMover(0, 0);
    run(m, 1, 1, STEP_S, 60, noBoxes);
    expect(Math.hypot(m.x, m.z)).toBeCloseTo(WALK_SPEED, 9);
    expect(speedOf(m)).toBeCloseTo(WALK_SPEED, 9);
  });

  it("S310-AC1: a half stick moves at half, from the first step", () => {
    const m = newMover(0, 0);
    advanceMover(m, 0, -0.5, STEP_S, noBoxes);
    expect(speedOf(m)).toBeCloseTo(WALK_SPEED / 2, 12);
  });

  it("S310-AC1: speed does not build against a wall, and pulling away goes at once", () => {
    const m = newMover(0, 0);
    run(m, 1, 0, STEP_S, 120, [wall(2, 2.4, -10, 10)]);
    expect(speedOf(m)).toBeLessThan(1e-6);
    run(m, -1, 0, STEP_S, 1, noBoxes);
    expect(m.vx).toBeCloseTo(-WALK_SPEED, 9);
  });

  it("S310-AC2: each step turns a fifth of the gap; a reversal is within 10 degrees after 13 steps", () => {
    expect(TURN_SHARE).toBeCloseTo(0.2, 12);
    const m = newMover(0, 0);
    run(m, 1, 0, STEP_S, 120, noBoxes); // facing +x
    const off = (target: number) => Math.abs(Math.atan2(Math.sin(m.heading - target), Math.cos(m.heading - target)));
    const back = Math.atan2(-1, 0);
    const before = off(back);
    advanceMover(m, -1, 0, STEP_S, noBoxes);
    // the move takes the new way at once; the facing turns a fifth of the way
    expect(m.vx).toBeCloseTo(-WALK_SPEED, 9);
    expect(off(back)).toBeCloseTo(before * 0.8, 9);
    for (let i = 1; i < 12; i++) advanceMover(m, -1, 0, STEP_S, noBoxes);
    expect(off(back)).toBeGreaterThan((10 * Math.PI) / 180); // 12 steps: 0.8^12 of a half turn, still over 10 degrees
    advanceMover(m, -1, 0, STEP_S, noBoxes);
    expect(off(back)).toBeLessThan((10 * Math.PI) / 180); // 13 steps (0.217 s)
  });

  it("S310-AC2: standing keeps its facing", () => {
    const m = newMover(0, 0);
    run(m, 1, 0, STEP_S, 3, noBoxes);
    const h = m.heading;
    run(m, 0, 0, STEP_S, 60, noBoxes);
    expect(m.heading).toBe(h);
  });
});
