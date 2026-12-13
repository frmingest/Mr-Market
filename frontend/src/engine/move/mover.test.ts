import { describe, expect, it } from "vitest";
import {
  ACCEL,
  DECEL,
  INSTANT,
  MAX_STEPS,
  MOVER_RADIUS,
  STEP_S,
  WALK_SPEED,
  advanceMover,
  newMover,
  smoothAngle,
  type Box,
  type MoverRates,
} from "./mover";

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
  rates?: MoverRates,
) {
  for (let i = 0; i < frames; i++) advanceMover(m, wx, wz, dt, boxes, speed, rates);
}

/** S301-AC10's push-out tests run without weight, so they test the push-out alone (S304 plan decision 3). */
function runInstant(m: ReturnType<typeof newMover>, wx: number, wz: number, dt: number, frames: number, boxes: Box[], speed?: number) {
  run(m, wx, wz, dt, frames, boxes, speed, INSTANT);
}

const speedOf = (m: ReturnType<typeof newMover>) => Math.hypot(m.vx, m.vz);

describe("mover", () => {
  it("S301-AC2: once at speed, walks 4 m each second of 60 Hz frames", () => {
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
    expect(a.z).toBeGreaterThan(3.6); // 4 m less the speed-up (S304-AC1)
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
    expect(smoothAngle(3, -3, 0.05, 10)).toBeGreaterThan(3);
    expect(smoothAngle(-3, 3, 0.05, 10)).toBeLessThan(-3);
    expect(smoothAngle(1, 1, 0.05, 10)).toBe(1);
    expect(smoothAngle(0, 1, 0, 10)).toBe(0);
  });

  it("S301-AC10: the corner slides along the wall, never through", () => {
    const m = newMover(0, 0);
    const boxes = [wall(2, 2.4, -10, 10)];
    runInstant(m, 1, 1, 1 / 60, 120, boxes);
    expect(m.x).toBeLessThanOrEqual(2 - MOVER_RADIUS + 1e-6);
    expect(m.z).toBeGreaterThan(4);
  });

  it("S301-AC10: a concave corner holds the figure, no pass, no jitter", () => {
    const m = newMover(0, 0);
    const boxes = [wall(2, 2.4, -10, 10), wall(-10, 10, 2, 2.4)];
    runInstant(m, 1, 1, 1 / 60, 240, boxes);
    const x = m.x;
    const z = m.z;
    expect(x).toBeLessThanOrEqual(2 - MOVER_RADIUS + 1e-6);
    expect(z).toBeLessThanOrEqual(2 - MOVER_RADIUS + 1e-6);
    runInstant(m, 1, 1, 1 / 60, 10, boxes);
    expect(Math.abs(m.x - x)).toBeLessThan(1e-3);
    expect(Math.abs(m.z - z)).toBeLessThan(1e-3);
  });

  it("S301-AC10: a convex box corner is rounded, not caught", () => {
    const m = newMover(0, 1.2);
    const boxes = [wall(2, 3, 0, 1)];
    runInstant(m, 1, 0, 1 / 60, 240, boxes);
    // pushed off the corner by the circle, then free to pass on
    expect(m.x).toBeGreaterThan(3 + MOVER_RADIUS);
  });

  it("S301-AC10: a 0.4 m wall at 11 m/s holds", () => {
    const boxes = [wall(5, 5.4, -50, 50)];
    for (const dt of [1 / 60, 1 / 30, 1 / 144, 0.05]) {
      const m = newMover(0, 0);
      runInstant(m, 1, 0, dt, 600, boxes, 11);
      expect(m.x).toBeLessThanOrEqual(5 - MOVER_RADIUS + 1e-6);
      expect(m.x).toBeGreaterThan(5 - MOVER_RADIUS - 0.3);
    }
  });

  it("S301-AC10: a 0.4 m wall at 11 m/s holds from the far side too", () => {
    const boxes = [wall(5, 5.4, -50, 50)];
    const m = newMover(8, 0);
    runInstant(m, -1, 0, 1 / 60, 600, boxes, 11);
    expect(m.x).toBeGreaterThanOrEqual(5.4 + MOVER_RADIUS - 1e-6);
  });

  it("S301-AC10: a diagonal run at 11 m/s into a wall slides, not tunnels", () => {
    const boxes = [wall(-50, 50, 5, 5.4)];
    const m = newMover(0, 0);
    runInstant(m, 0.6, 0.8, 1 / 60, 300, boxes, 11);
    expect(m.z).toBeLessThanOrEqual(5 - MOVER_RADIUS + 1e-6);
    expect(m.x).toBeGreaterThan(10);
  });

  it("S301-AC10: one 0.5 s frame runs 3 steps and drops the rest", () => {
    const m = newMover(0, 0);
    const steps = advanceMover(m, 1, 0, 0.5, noBoxes, WALK_SPEED, INSTANT);
    expect(steps).toBe(MAX_STEPS);
    expect(m.x).toBeCloseTo(WALK_SPEED * STEP_S * MAX_STEPS, 6);
    // dropped time is not owed: the next small frame runs no more than its own share
    const next = advanceMover(m, 1, 0, STEP_S, noBoxes, WALK_SPEED, INSTANT);
    expect(next).toBe(1);
  });

  it("S301-AC10: one 0.5 s frame against a thin wall at 11 m/s holds", () => {
    const m = newMover(4.5, 0);
    advanceMover(m, 1, 0, 0.5, [wall(5, 5.4, -5, 5)], 11, INSTANT);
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
    runInstant(m, 1, 0, 0.1, 10, noBoxes);
    expect(Object.keys(m).sort().join()).toBe(keys);
  });

  it("S304-AC1: reaches 4 m/s in 0.12 to 0.25 s", () => {
    const m = newMover(0, 0);
    let t = 0;
    while (speedOf(m) < WALK_SPEED - 1e-9 && t < 1) {
      advanceMover(m, 1, 0, STEP_S, noBoxes);
      t += STEP_S;
    }
    expect(t).toBeGreaterThanOrEqual(0.12);
    expect(t).toBeLessThanOrEqual(0.25);
    expect(WALK_SPEED / ACCEL).toBeCloseTo(1 / 6, 6);
  });

  it("S304-AC1: stops in 0.15 s within 0.3 m", () => {
    const m = newMover(0, 0);
    run(m, 1, 0, STEP_S, 60, noBoxes);
    const x = m.x;
    let t = 0;
    while (speedOf(m) > 0 && t < 1) {
      advanceMover(m, 0, 0, STEP_S, noBoxes);
      t += STEP_S;
    }
    expect(t).toBeLessThanOrEqual(0.15 + 1e-9);
    expect(m.x - x).toBeLessThanOrEqual(0.3);
    expect(m.x - x).toBeGreaterThan(0);
    expect(WALK_SPEED / DECEL).toBeCloseTo(1 / 8, 6);
  });

  it("S304-AC1: a half stick tops out at half speed, the same way", () => {
    const m = newMover(0, 0);
    let t = 0;
    while (speedOf(m) < WALK_SPEED / 2 - 1e-9 && t < 1) {
      advanceMover(m, 0, -0.5, STEP_S, noBoxes);
      t += STEP_S;
    }
    expect(t).toBeLessThanOrEqual(0.25);
    run(m, 0, -0.5, STEP_S, 60, noBoxes);
    expect(speedOf(m)).toBeCloseTo(WALK_SPEED / 2, 6);
  });

  it("S304-AC1: speed does not build against a wall", () => {
    const m = newMover(0, 0);
    run(m, 1, 0, STEP_S, 120, [wall(2, 2.4, -10, 10)]);
    expect(speedOf(m)).toBeLessThan(1e-6);
    run(m, -1, 0, STEP_S, 1, noBoxes);
    // pulling away starts from a stand, with no stored push
    expect(m.vx).toBeCloseTo(-ACCEL * STEP_S, 6);
  });

  it("S304-AC1: with weight, S301-AC10's walls still hold at 11 m/s and every frame time", () => {
    const boxes = [wall(5, 5.4, -50, 50)];
    for (const dt of [1 / 60, 1 / 30, 1 / 144, 0.05, 0.5]) {
      const m = newMover(0, 0);
      run(m, 1, 0, dt, 600, boxes, 11);
      expect(m.x).toBeLessThanOrEqual(5 - MOVER_RADIUS + 1e-6);
      expect(m.x).toBeGreaterThan(5 - MOVER_RADIUS - 0.3);
    }
    const d = newMover(0, 0);
    run(d, 0.6, 0.8, 1 / 60, 300, [wall(-50, 50, 5, 5.4)], 11);
    expect(d.z).toBeLessThanOrEqual(5 - MOVER_RADIUS + 1e-6);
    expect(d.x).toBeGreaterThan(10);
    const c = newMover(0, 0);
    const corner = [wall(2, 2.4, -10, 10), wall(-10, 10, 2, 2.4)];
    run(c, 1, 1, 1 / 60, 240, corner);
    const x = c.x;
    const z = c.z;
    run(c, 1, 1, 1 / 60, 10, corner);
    expect(Math.abs(c.x - x)).toBeLessThan(1e-3);
    expect(Math.abs(c.z - z)).toBeLessThan(1e-3);
  });

  it("S304-AC1: at most 3 steps a frame, with weight too", () => {
    const m = newMover(0, 0);
    expect(advanceMover(m, 1, 0, 0.5, noBoxes)).toBe(MAX_STEPS);
  });

  it("S304-AC2: a turn, up to a half turn, faces the way within 10 degrees in 0.15 s", () => {
    const turns: ReadonlyArray<readonly [number, number]> = [
      [-1, 0], // a half turn
      [0, 1], // a quarter turn
      [-0.6, -0.8], // most of a half turn, the other side
    ];
    for (const [wx, wz] of turns) {
      const m = newMover(0, 0);
      run(m, 1, 0, STEP_S, 60, noBoxes); // at full speed, facing +x
      const target = Math.atan2(wx, wz);
      const off = () => Math.abs(Math.atan2(Math.sin(m.heading - target), Math.cos(m.heading - target)));
      let t = 0;
      while (off() > (10 * Math.PI) / 180 && t < 1) {
        advanceMover(m, wx, wz, STEP_S, noBoxes);
        t += STEP_S;
      }
      expect(t).toBeLessThanOrEqual(0.15 + 1e-9);
    }
  });

  it("S304-AC2: a reversal slows, then goes", () => {
    const m = newMover(0, 0);
    run(m, 1, 0, STEP_S, 60, noBoxes);
    const speeds: number[] = [];
    for (let i = 0; i < 30; i++) {
      advanceMover(m, -1, 0, STEP_S, noBoxes);
      speeds.push(m.vx);
    }
    // vx falls through zero (slows), then builds the other way (goes) and ends at full speed
    for (let i = 1; i < speeds.length; i++) expect(speeds[i]).toBeLessThanOrEqual(speeds[i - 1] + 1e-12);
    expect(speeds[0]).toBeGreaterThan(0);
    expect(speeds[speeds.length - 1]).toBeCloseTo(-WALK_SPEED, 6);
  });

  it("S304-AC2: from 0.15 s after a change, speed across the facing stays under 0.5 m/s", () => {
    for (const [wx, wz] of [
      [0, 1],
      [0, -1],
      [-1, 0],
      [0.6, 0.8],
      [-0.6, -0.8],
    ]) {
      const m = newMover(0, 0);
      run(m, 1, 0, STEP_S, 60, noBoxes);
      let t = 0;
      for (let i = 0; i < 60; i++) {
        advanceMover(m, wx, wz, STEP_S, noBoxes);
        t += STEP_S;
        if (t >= 0.15 - 1e-9) {
          const across = Math.abs(m.vx * Math.cos(m.heading) - m.vz * Math.sin(m.heading));
          expect(across).toBeLessThan(0.5);
        }
      }
    }
  });
});
