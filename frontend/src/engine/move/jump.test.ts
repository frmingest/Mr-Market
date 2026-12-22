// S311: Space jumps with Aladdin's numbers; the ground rules do not change in the air (plan decisions 1 to 4, 7).
import { describe, expect, it } from "vitest";
import { ignoreKeyDown, keyDown, keyIdOf, keyUp, newKeys, ownsSpace, releaseAll } from "./input";
import {
  GRAVITY,
  JUMP_SPEED,
  MOVER_RADIUS,
  RUN_SPEED,
  STEP_S,
  WALK_SPEED,
  advanceMover,
  drawnPose,
  land,
  newMover,
  placeMover,
  type Box,
  type Pose,
} from "./mover";

const noBoxes: Box[] = [];
const step = (m: ReturnType<typeof newMover>, held: boolean, tap = false, dt = STEP_S) =>
  advanceMover(m, 0, 0, dt, noBoxes, WALK_SPEED, held, tap);

describe("S311 the arc", () => {
  it("S311-AC1: peaks at 1.375 m on step 20 and lands at exactly 0 on step 40", () => {
    expect(JUMP_SPEED).toBe(8.5);
    expect(GRAVITY).toBe(25);
    const m = newMover(0, 0);
    const heights: number[] = [];
    for (let i = 0; i < 45; i++) {
      step(m, i === 0);
      heights.push(m.y);
    }
    expect(heights[0]).toBeCloseTo(0.134722, 6);
    expect(Math.max(...heights)).toBe(heights[19]);
    expect(heights[19]).toBeCloseTo(1.375, 9);
    expect(heights[38]).toBeCloseTo(13 / 120, 9);
    expect(heights.slice(39)).toEqual([0, 0, 0, 0, 0, 0]);
    expect(m.vy).toBe(0);
    expect(Math.min(...heights)).toBe(0);
  });

  it("S311-AC1: the same peak and the same 40 steps at 30, 60 and 144 Hz frames", () => {
    for (const hz of [30, 60, 144]) {
      const m = newMover(0, 0);
      let peak = 0;
      let steps = 0;
      do {
        steps += step(m, steps === 0, false, 1 / hz);
        // At 30 Hz a frame ends on every second step, and step 20 is one of them.
        peak = Math.max(peak, m.y);
      } while (steps === 0 || m.y > 0);
      expect(peak, `${hz} Hz`).toBeCloseTo(1.375, 9);
      expect(steps, `${hz} Hz`).toBe(40);
    }
  });
});

describe("S311 when Space jumps", () => {
  it("S311-AC2: a held jump takes off on the step after landing", () => {
    const m = newMover(0, 0);
    for (let i = 0; i < 40; i++) step(m, true);
    expect(m.y).toBe(0);
    step(m, true);
    expect(m.y).toBeCloseTo(0.134722, 6);
  });

  it("S311-AC2: Space in the air never lifts the hero higher", () => {
    const once = newMover(0, 0);
    const held = newMover(0, 0);
    for (let i = 0; i < 39; i++) {
      step(once, i === 0);
      step(held, true, true);
      expect(held.y).toBe(once.y);
    }
  });

  it("S311-AC2: a tap in the air is forgotten, also when a 3-step frame lands", () => {
    const m = newMover(0, 0);
    step(m, false, true);
    for (let i = 1; i < 39; i++) step(m, false);
    expect(m.y).toBeGreaterThan(0);
    expect(step(m, false, true, 3 * STEP_S)).toBe(3); // step 40 lands, two more stand
    expect(m.y).toBe(0);
    expect(m.vy).toBe(0);
  });

  it("S311-AC2: a tap let go before a step still counts as pressed, and release-all drops it", () => {
    const k = newKeys();
    expect(keyIdOf("Space", " ")).toBe("Space");
    keyDown(k, "Space");
    keyUp(k, "Space");
    expect(k.jump).toBe(false);
    expect(k.jumpTap).toBe(true);
    const m = newMover(0, 0);
    step(m, k.jump, k.jumpTap);
    expect(m.y).toBeGreaterThan(0);
    keyDown(k, "Space");
    releaseAll(k);
    expect(k.jump || k.jumpTap).toBe(false);
  });
});

describe("S311 moving in the air", () => {
  it("S311-AC3: air speed, stop, turn and path equal the ground's", () => {
    const ground = newMover(0, 0);
    const air = newMover(0, 0);
    // Walk, run, turn back, stop: all inside one jump.
    const plan: [number, number, number][] = [[1, 0, WALK_SPEED], [1, 0, RUN_SPEED], [-1, 0, RUN_SPEED], [0, 0, WALK_SPEED]];
    for (const [i, [x, z, speed]] of plan.entries()) {
      for (let n = 0; n < 9; n++) {
        advanceMover(ground, x, z, STEP_S, noBoxes, speed);
        advanceMover(air, x, z, STEP_S, noBoxes, speed, i === 0 && n === 0);
        expect(air.y).toBeGreaterThan(0);
        expect([air.x, air.z, air.vx, air.vz, air.heading]).toEqual([ground.x, ground.z, ground.vx, ground.vz, ground.heading]);
      }
    }
  });

  it("S311-AC3: a 0.4 m wall holds at 11 m/s through jump after jump, and the hero lands on the ground", () => {
    const wall: Box = { minX: 5, maxX: 5.4, minZ: -50, maxZ: 50 };
    for (const dt of [1 / 60, 1 / 30, 1 / 144, 0.05]) {
      const m = newMover(0, 0);
      for (let i = 0; i < 600; i++) {
        advanceMover(m, 1, 0, dt, [wall], RUN_SPEED, true);
        expect(m.x).toBeLessThanOrEqual(5 - MOVER_RADIUS + 1e-9);
      }
      for (let i = 0; i < 100; i++) advanceMover(m, 1, 0, dt, [wall], RUN_SPEED);
      expect(m.y).toBe(0);
    }
  });
});

describe("S311 who gets Space", () => {
  /** A focused element inside the given ancestors, as `closest` sees it. */
  const at = (...matches: string[]) => ({ closest: (sel: string) => (sel.split(",").some((s) => matches.includes(s.trim())) ? {} : null) });

  it("S311-AC4: buttons, links and dialogs own Space; the yard and the guide's box do not", () => {
    for (const s of ["button", "a[href]", "summary", "[role=button]", "[role=dialog]", "[role=alertdialog]"]) expect(ownsSpace(at(s)), s).toBe(true);
    expect(ownsSpace(at())).toBe(false);
    expect(ownsSpace(null)).toBe(false);
    expect(ownsSpace({})).toBe(false); // the document itself has no closest
  });

  it("S311-AC4: Space with Ctrl, Alt or Cmd, or in a field, is ignored", () => {
    for (const mod of ["ctrlKey", "altKey", "metaKey"]) expect(ignoreKeyDown({ [mod]: true })).toBe(true);
    expect(ignoreKeyDown({ target: { tagName: "INPUT" } })).toBe(true);
  });

  it("S311-AC4: a Space key down is ours to stop, and a Space key up is never stopped", () => {
    const k = newKeys();
    expect(keyDown(k, "Space")).toBe(true);
    expect(keyUp(k, "Space")).toBe(false);
  });

  it("S311-AC4: letting go ends no arc", () => {
    const m = newMover(0, 0);
    step(m, true);
    for (let i = 1; i < 20; i++) step(m, false);
    expect(m.y).toBeCloseTo(1.375, 9);
  });
});

describe("S311 the drawn height and coming back", () => {
  it("S311-AC5: at 60, 75, 144 and 165 Hz the drawn height rises without a step back and stays between the last two steps", () => {
    for (const hz of [60, 75, 144, 165]) {
      const m = newMover(0, 0);
      const pose: Pose = { x: 0, y: 0, z: 0, heading: 0 };
      let last = 0;
      let up = 0;
      for (let i = 0; i < hz; i++) {
        step(m, i < hz / 30, false, 1 / hz);
        drawnPose(m, pose);
        expect(pose.y).toBeGreaterThanOrEqual(Math.min(m.fromY, m.y) - 1e-12);
        expect(pose.y).toBeLessThanOrEqual(Math.max(m.fromY, m.y) + 1e-12);
        if (m.vy > 0) {
          expect(pose.y, `${hz} Hz`).toBeGreaterThanOrEqual(last - 1e-12);
          if (pose.y > last) up++;
        }
        last = pose.y;
      }
      expect(up, `${hz} Hz glides up`).toBeGreaterThan(hz / 4);
      expect(pose.y).toBe(0);
    }
  });

  it("S311-AC7: a placed mover stands at the start with no height or speed", () => {
    const m = newMover(0, 0);
    for (let i = 0; i < 10; i++) step(m, true);
    placeMover(m, 4, -2);
    expect(m).toEqual(newMover(4, -2));
  });

  it("S311-AC7: land keeps the spot and clears the jump", () => {
    const m = newMover(3, 4);
    for (let i = 0; i < 10; i++) step(m, true);
    land(m);
    expect([m.x, m.y, m.z, m.vy, m.fromY]).toEqual([3, 0, 4, 0, 0]);
    step(m, false);
    expect(m.y).toBe(0);
  });
});
