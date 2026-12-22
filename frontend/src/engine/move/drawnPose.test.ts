import { describe, expect, it } from "vitest";
import { cameraOffset, FOCUS_HEIGHT, placeCamera } from "../camera/cameraFit";
import { newView } from "../camera/view";
import { advanceMover, drawnPose, newMover, placeMover, RUN_SPEED, STEP_S, WALK_SPEED, type Box, type Pose } from "./mover";

// S310-AC12: the hero and the view are drawn evenly at any screen rate. The mover's own steps stay S310-AC1's.
const noBoxes: Box[] = [];
const newPose = (): Pose => ({ x: 0, y: 0, z: 0, heading: 0 });
/** Pixels per radian at the middle of a 1080-line screen with the 60 degree view. */
const PX_PER_RAD = 540 / Math.tan(Math.PI / 6);

/** Frame times that wander by up to 1 ms either way, the same every run. */
function* frames(hz: number, count: number) {
  let seed = 1;
  for (let i = 0; i < count; i++) {
    seed = (seed * 16807) % 2147483647;
    yield 1 / hz + (seed / 2147483647 - 0.5) * 0.002;
  }
}

describe("drawn pose", () => {
  for (const hz of [60, 75, 144, 165]) {
    for (const speed of [WALK_SPEED, RUN_SPEED]) {
      it(`S310-AC12: at ${hz} Hz and ${speed} m/s every frame moves the hero by its own time, and the view holds still`, () => {
        const m = newMover(0, 0);
        const pose = newPose();
        const view = newView();
        const offset = cameraOffset(view, { x: 0, y: 0, z: 0 });
        const cam = { x: 0, y: 0, z: 0 };
        let t = 0;
        let lastX = 0;
        let lastTurn = 0;
        for (const dt of frames(hz, hz * 3)) {
          advanceMover(m, 1, 0, dt, noBoxes, speed);
          drawnPose(m, pose);
          placeCamera(cam, { x: pose.x + offset.x, y: FOCUS_HEIGHT + offset.y, z: pose.z + offset.z }, dt, false, t === 0);
          const turn = Math.atan2(pose.x - cam.x, cam.z - pose.z) * PX_PER_RAD;
          t += dt;
          if (t > 1.5) {
            expect((pose.x - lastX) / dt).toBeCloseTo(speed, 6);
            expect(Math.abs(turn - lastTurn), "view shake in pixels").toBeLessThan(1);
          }
          lastX = pose.x;
          lastTurn = turn;
        }
      });
    }
  }

  it("S310-AC12: the drawn hero trails the mover by at most one step and never passes it, in the open and at a wall", () => {
    const wall: Box = { minX: 2, maxX: 2.4, minZ: -5, maxZ: 5 };
    const m = newMover(0, 0);
    const pose = newPose();
    for (const dt of frames(144, 144)) {
      advanceMover(m, 1, 0, dt, [wall], RUN_SPEED);
      drawnPose(m, pose);
      expect(pose.x).toBeLessThanOrEqual(m.x + 1e-9);
      expect(m.x - pose.x).toBeLessThanOrEqual(RUN_SPEED * STEP_S + 1e-9);
    }
    expect(pose.x).toBeCloseTo(m.x, 9);
  });

  it("S310-AC12: when the key is let go the drawn hero reaches the mover's spot within two steps, with no step back", () => {
    const m = newMover(0, 0);
    const pose = newPose();
    for (const dt of frames(144, 60)) advanceMover(m, 1, 0, dt, noBoxes, RUN_SPEED);
    const stop = m.x;
    let last = drawnPose(m, pose).x;
    let t = 0;
    for (const dt of frames(144, 6)) {
      advanceMover(m, 0, 0, dt, noBoxes, RUN_SPEED);
      drawnPose(m, pose);
      expect(pose.x).toBeGreaterThanOrEqual(last - 1e-9);
      last = pose.x;
      t += dt;
      if (t >= 2 * STEP_S) expect(pose.x).toBeCloseTo(stop, 9);
    }
    expect(t).toBeGreaterThan(2 * STEP_S);
  });

  it("S310-AC12: the facing glides the short way round", () => {
    const m = newMover(0, 0);
    m.fromHeading = 3.1;
    m.heading = -3.1;
    m.accum = STEP_S / 2;
    expect(Math.abs(drawnPose(m, newPose()).heading)).toBeCloseTo(Math.PI, 6);
  });

  it("S310-AC12: a fresh visit stands at the spawn, with no glide from the last visit", () => {
    const m = newMover(0, 0);
    for (const dt of frames(144, 30)) advanceMover(m, 1, 1, dt, noBoxes, RUN_SPEED);
    placeMover(m, 4, -2);
    expect(m).toEqual(newMover(4, -2));
    expect(drawnPose(m, newPose())).toEqual({ x: 4, y: 0, z: -2, heading: 0 });
  });
});
