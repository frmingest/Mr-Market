import { describe, expect, it } from "vitest";
import {
  CAMERA_PITCH_MIN,
  DISTANCE_MAX,
  DISTANCE_MIN,
  LOOK_PER_PX,
  PITCH_MAX,
  PITCH_MIN,
  WHEEL_STEP_M,
  dragView,
  keyView,
  lookView,
  newView,
  newViewKeys,
  pinchZoom,
  releaseViewKeys,
  resetView,
  setViewKey,
  startDistance,
  viewKeyOf,
  wheelStep,
} from "./view";

const DEG = Math.PI / 180;
/** A view in the open middle of every range, so a test sees each change on its own. */
const mid = () => ({ yaw: 0, pitch: 0.45, distance: 7 });

describe("view", () => {
  it("S310-AC7: a visit starts behind the hero at 0.45 rad and 7 m on a wide screen", () => {
    expect(newView(1440 / 900)).toEqual({ yaw: 0, pitch: 0.45, distance: 7 });
    expect(newView(1)).toEqual({ yaw: 0, pitch: 0.45, distance: 7 });
  });

  it("S310-AC7: a taller screen starts 7 / aspect away, at most 11 m; a bad aspect counts as wide", () => {
    expect(startDistance(0.8)).toBeCloseTo(8.75, 12);
    expect(startDistance(390 / 844)).toBe(11);
    expect(newView(390 / 844)).toEqual({ yaw: 0, pitch: 0.45, distance: 11 });
    for (const bad of [NaN, Infinity, 0, -1]) expect(startDistance(bad)).toBe(7);
  });

  it("S310-AC7: reset returns to the start view for the screen it is given", () => {
    const v = newView(16 / 9);
    dragView(v, 200, 100);
    wheelStep(v, 300);
    expect(resetView(v, 16 / 9)).toEqual(newView(16 / 9));
    dragView(v, 200, 100);
    expect(resetView(v, 390 / 844)).toEqual(newView(390 / 844));
  });

  it("S310-AC4: pitch stays in -1.4 to 1.25; the camera's lowest angle is 0.05", () => {
    expect([PITCH_MIN, PITCH_MAX, CAMERA_PITCH_MIN]).toEqual([-1.4, 1.25, 0.05]);
    const v = mid();
    dragView(v, 0, -100_000);
    expect(v.pitch).toBe(PITCH_MIN);
    dragView(v, 0, 100_000);
    expect(v.pitch).toBe(PITCH_MAX);
    keyView(v, { ...newViewKeys(), down: true }, 100);
    expect(v.pitch).toBe(PITCH_MIN);
  });

  it("S310-AC5: a finger turns the view 0.3 and tilts it 0.2 degrees a pixel, in radians; turn wraps round", () => {
    const v = mid();
    dragView(v, 100, 0);
    expect(v.yaw).toBeCloseTo(-30 * DEG, 12);
    expect(v.pitch).toBe(0.45);
    dragView(v, 0, 50);
    expect(v.pitch).toBeCloseTo(0.45 + 10 * DEG, 12);
    dragView(v, -100, -50);
    expect(v.yaw).toBeCloseTo(0, 12);
    expect(v.pitch).toBeCloseTo(0.45, 12);
    dragView(v, -700, 0); // 210 degrees left wraps to -150
    expect(v.yaw).toBeCloseTo(-150 * DEG, 9);
    for (const [dx, dy] of [
      [NaN, 0],
      [0, Infinity],
    ]) {
      const w = mid();
      dragView(w, dx, dy);
      expect(w).toEqual(mid());
    }
  });

  it("S310-AC5: Q, E turn at pi/2 and R, F tilt at pi/4 rad/s", () => {
    const v = mid();
    const k = newViewKeys();
    k.left = true;
    keyView(v, k, 0.5);
    expect(v.yaw).toBeCloseTo(Math.PI / 4, 12);
    k.left = false;
    k.right = true;
    keyView(v, k, 1);
    expect(v.yaw).toBeCloseTo(-Math.PI / 4, 12);
    k.right = false;
    k.up = true;
    keyView(v, k, 0.4);
    expect(v.pitch).toBeCloseTo(0.45 + Math.PI / 10, 12);
    k.up = false;
    k.down = true;
    keyView(v, k, 0.4);
    expect(v.pitch).toBeCloseTo(0.45, 12);
  });

  it("S310-AC5: the keys are Q, E, R, F, + and - by their place on the board, main and number keys", () => {
    expect(viewKeyOf("KeyQ")).toBe("left");
    expect(viewKeyOf("KeyE")).toBe("right");
    expect(viewKeyOf("KeyR")).toBe("up");
    expect(viewKeyOf("KeyF")).toBe("down");
    expect(viewKeyOf("Equal")).toBe("closer");
    expect(viewKeyOf("NumpadAdd")).toBe("closer");
    expect(viewKeyOf("Minus")).toBe("further");
    expect(viewKeyOf("NumpadSubtract")).toBe("further");
    expect(viewKeyOf("KeyW")).toBeNull();
    expect(viewKeyOf(undefined)).toBeNull();
    const k = newViewKeys();
    expect(setViewKey(k, "KeyQ", true)).toBe(true);
    expect(k.left).toBe(true);
    expect(setViewKey(k, "ArrowUp", true)).toBe(false);
    // typing in a text field is the field's, not the view's; letting go still counts
    expect(setViewKey(k, "KeyE", true, "INPUT")).toBe(false);
    expect(setViewKey(k, "KeyE", true, "textarea")).toBe(false);
    expect(k.right).toBe(false);
    expect(setViewKey(k, "KeyQ", false, "INPUT")).toBe(true);
    expect(k.left).toBe(false);
    expect(setViewKey(k, "KeyR", true, "CANVAS")).toBe(true);
    releaseViewKeys(k);
    expect(k).toEqual(newViewKeys());
  });

  it("S310-AC13: a notch moves 0.8 m whatever its size; up comes closer", () => {
    expect(WHEEL_STEP_M).toBe(0.8);
    const v = mid();
    wheelStep(v, -1);
    expect(v.distance).toBeCloseTo(6.2, 12);
    wheelStep(v, -500);
    expect(v.distance).toBeCloseTo(5.4, 12);
    wheelStep(v, 3);
    expect(v.distance).toBeCloseTo(6.2, 12);
    for (const bad of [0, NaN, Infinity]) wheelStep(v, bad);
    expect(v.distance).toBeCloseTo(6.2, 12);
  });

  it("S310-AC13: distance stays 3 to 11", () => {
    expect([DISTANCE_MIN, DISTANCE_MAX]).toEqual([3, 11]);
    const v = mid();
    for (let i = 0; i < 20; i++) wheelStep(v, 100);
    expect(v.distance).toBe(11);
    for (let i = 0; i < 20; i++) wheelStep(v, -100);
    expect(v.distance).toBe(3);
  });

  it("S310-AC13: + and - and the pinch stay within it", () => {
    const v = mid();
    const k = newViewKeys();
    k.further = true;
    keyView(v, k, 0.5);
    expect(v.distance).toBeCloseTo(7 * Math.sqrt(1.6), 9);
    keyView(v, k, 10);
    expect(v.distance).toBe(11);
    k.further = false;
    k.closer = true;
    keyView(v, k, 10);
    expect(v.distance).toBe(3);
    const p = mid();
    pinchZoom(p, 100, 140); // apart comes closer
    expect(p.distance).toBeCloseTo(5, 12);
    pinchZoom(p, 100, 1000);
    expect(p.distance).toBe(3);
    pinchZoom(p, 1000, 10);
    expect(p.distance).toBe(11);
    const q = mid();
    pinchZoom(q, 0, 100);
    pinchZoom(q, 100, -1);
    pinchZoom(q, Infinity, 100);
    expect(q).toEqual(mid());
  });

  it("S310-AC3: a move of dx, dy turns the view 0.0025 rad a pixel: right turns right, down raises the camera", () => {
    expect(LOOK_PER_PX).toBe(0.0025);
    const v = mid();
    lookView(v, 100, 40);
    expect(v.yaw).toBeCloseTo(-0.25, 12);
    expect(v.pitch).toBeCloseTo(0.55, 12);
    lookView(v, 0, 100_000);
    expect(v.pitch).toBe(PITCH_MAX);
    lookView(v, NaN, 1);
    lookView(v, 1, Infinity);
    expect(v.yaw).toBeCloseTo(-0.25, 12);
    expect(lookView(v, 1, 1)).toBe(v);
  });

  it("S304-AC9: the view has no glide: with no input, frame after frame, nothing changes", () => {
    const v = mid();
    dragView(v, 37, -12);
    const held = { ...v };
    const k = newViewKeys();
    for (let i = 0; i < 120; i++) keyView(v, k, 1 / 60);
    expect(v).toEqual(held);
    keyView(v, { ...k, left: true }, NaN);
    keyView(v, { ...k, left: true }, -1);
    expect(v).toEqual(held);
  });

  it("S304-AC9: every view function writes into the view it is given", () => {
    const v = mid();
    const k = newViewKeys();
    expect(dragView(v, 1, 1)).toBe(v);
    expect(keyView(v, k, 0.1)).toBe(v);
    expect(wheelStep(v, 1)).toBe(v);
    expect(pinchZoom(v, 1, 2)).toBe(v);
    expect(resetView(v)).toBe(v);
  });
});

describe("S103 start tilt", () => {
  it("S103-AC14: a reset may name its own start tilt; the turn and S310's distance stay", () => {
    for (const aspect of [1440 / 900, 390 / 844, 360 / 640]) {
      const v = { yaw: 1, pitch: 1, distance: 3 };
      expect(resetView(v, aspect, 0.2)).toEqual({ yaw: 0, pitch: 0.2, distance: startDistance(aspect) });
    }
  });

  it("S103-AC14: with no tilt, or an unknown one, a reset is the yard's 0.45 rad, and a wild one stays in range", () => {
    expect(resetView(mid(), 1.6).pitch).toBe(0.45);
    expect(resetView(mid(), 1.6, undefined).pitch).toBe(0.45);
    expect(resetView(mid(), 1.6, Number.NaN).pitch).toBe(0.45);
    expect(resetView(mid(), 1.6, 9).pitch).toBe(PITCH_MAX);
    expect(resetView(mid(), 1.6, -9).pitch).toBe(PITCH_MIN);
  });
});
