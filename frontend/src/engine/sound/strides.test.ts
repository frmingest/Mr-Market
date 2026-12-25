import { describe, expect, it } from "vitest";
import { RUN_SPEED, STEP_S, WALK_SPEED, advanceMover, drawnPose, newMover, type Box, type Pose } from "../move/mover";
import { RUN_STRIDE, WALK_STRIDE, newStrides, resetStrides, stride, type Strides } from "./strides";

/** Walks a straight line in frames of `frame` metres and counts what is heard. */
function line(s: Strides, metres: number, run: boolean, frame = 0.05) {
  let steps = 0;
  const n = Math.round(metres / frame);
  for (let i = 0; i <= n; i += 1) if (stride(s, i * frame, 0, 0, run) === "step") steps += 1;
  return steps;
}

/** The real mover, drawn frame by frame: what the Walker feeds the rule. */
function drive(frames: number, dt: number, opts: { boxes?: readonly Box[]; speed?: number; wishZ?: number; held?: boolean; tapFirst?: boolean }) {
  const m = newMover(0, 0);
  const pose: Pose = { x: 0, y: 0, z: 0, heading: 0 };
  const s = newStrides();
  const heard = { step: 0, land: 0 };
  stride(s, 0, 0, 0, false);
  for (let i = 0; i < frames; i += 1) {
    advanceMover(m, 0, opts.wishZ ?? 0, dt, opts.boxes ?? [], opts.speed ?? WALK_SPEED, opts.held, opts.tapFirst && i === 0);
    const at = drawnPose(m, pose);
    const got = stride(s, at.x, at.y, at.z, opts.speed === RUN_SPEED);
    if (got) heard[got] += 1;
  }
  return { heard, m };
}

describe("strides", () => {
  it("S315-AC3: one step each 0.75 m walked and each 1.1 m run", () => {
    expect([WALK_STRIDE, RUN_STRIDE]).toEqual([0.75, 1.1]);
    expect(line(newStrides(), 7.5, false)).toBe(10);
    expect(line(newStrides(), 11, true)).toBe(10);
    expect(line(newStrides(), 0.7, false)).toBe(0);
  });
  it("S315-AC3: standing gives no step", () => {
    const s = newStrides();
    for (let i = 0; i < 200; i += 1) expect(stride(s, 3, 0, 4, false)).toBeNull();
  });
  it("S315-AC3: stopped by a wall gives no step", () => {
    const wall: Box = { minX: -5, maxX: 5, minZ: 0.35, maxZ: 1 };
    const { heard, m } = drive(120, STEP_S, { boxes: [wall], wishZ: 1 });
    expect(m.z).toBeCloseTo(0, 6);
    expect(heard).toEqual({ step: 0, land: 0 });
  });
  it("S315-AC3: a jump gives no step in the air and one landing", () => {
    const { heard } = drive(90, STEP_S, { wishZ: 1, tapFirst: true });
    // The jump lasts 40 steps of the 90; only the 50 on the ground, 5 m, are walked.
    expect(heard.land).toBe(1);
    expect(heard.step).toBe(6);
  });
  it("S315-AC3: a jump on the spot lands once, at a fast or a slow frame rate", () => {
    for (const dt of [STEP_S, STEP_S * 1.37, STEP_S * 3]) expect(drive(100, dt, { tapFirst: true }).heard).toEqual({ step: 0, land: 1 });
  });
  it("S315-AC3: Space held: each touch of the ground is heard, even between two drawn frames", () => {
    // One jump is 40 fixed steps; 200 steps hold five of them, and the fifth ends on the last step.
    for (const dt of [STEP_S, STEP_S * 1.37, STEP_S * 3]) {
      const { heard } = drive(Math.round((200 * STEP_S) / dt) + 2, dt, { held: true });
      expect(heard.step).toBe(0);
      expect(heard.land).toBeGreaterThanOrEqual(4);
      expect(heard.land).toBeLessThanOrEqual(5);
    }
  });
  it("S315-AC3: a hero moved to a new spot, or reset, takes no step", () => {
    const s = newStrides();
    stride(s, 0, 0, 0, false);
    stride(s, 0.7, 0, 0, false);
    expect(stride(s, 9, 0, 9, false)).toBeNull(); // far further than a frame can walk
    expect(stride(s, 9.1, 0, 9, false)).toBe("step"); // the 0.7 m walked still counts
    resetStrides(s);
    expect(stride(s, 9.9, 0, 9, false)).toBeNull();
    expect(stride(s, 10.6, 0, 9, false)).toBeNull();
  });
});
