import { describe, expect, it } from "vitest";
import { PITCH_DEG } from "./cameraFit";
import {
  PITCH_MAX,
  PITCH_MIN,
  START_PITCH,
  ZOOM_MAX,
  ZOOM_MIN,
  dragView,
  keyView,
  newView,
  newViewKeys,
  pinchZoom,
  releaseViewKeys,
  resetView,
  startZoom,
  setViewKey,
  viewKeyOf,
  wheelPixels,
  wheelZoom,
} from "./view";

/** S301's own framing, which the S304 tests below start from (the start view is S308's). */
const s301View = () => ({ yaw: 0, pitch: PITCH_DEG, zoom: 1 });

describe("view", () => {
  it("S308-AC1: a fresh view is behind the hero at 20 degrees, 1.2 on a wide screen and 0.7 on a tall one", () => {
    expect(newView(1440 / 900)).toEqual({ yaw: 0, pitch: 20, zoom: 1.2 });
    expect(newView(1)).toEqual({ yaw: 0, pitch: 20, zoom: 1.2 });
    expect(newView(390 / 844)).toEqual({ yaw: 0, pitch: 20, zoom: 0.7 });
    expect(START_PITCH).toBe(PITCH_MIN);
    expect(PITCH_DEG).toBe(50); // S301's framing without a view is unchanged
  });

  it("S308-AC1: a bad aspect counts as wide", () => {
    for (const bad of [NaN, Infinity, 0, -1]) expect(startZoom(bad)).toBe(1.2);
  });

  it("S308-AC1: reset returns to the start view for the screen it is given", () => {
    const v = newView(16 / 9);
    dragView(v, 200, 100);
    wheelZoom(v, 300);
    expect(resetView(v, 16 / 9)).toEqual(newView(16 / 9));
    dragView(v, 200, 100);
    expect(resetView(v, 390 / 844)).toEqual(newView(390 / 844));
  });

  it("S304-AC5: a drag right swings the camera left (yaw falls); a drag down raises it (pitch rises)", () => {
    const v = s301View();
    dragView(v, 100, 0);
    expect(v.yaw).toBeCloseTo(-30, 9);
    expect(v.pitch).toBe(50);
    dragView(v, 0, 50);
    expect(v.pitch).toBeCloseTo(60, 9);
    dragView(v, -100, -50);
    expect(v.yaw).toBeCloseTo(0, 9);
    expect(v.pitch).toBeCloseTo(50, 9);
  });

  it("S304-AC5: tilt is kept in 20 to 70 degrees; turn wraps round", () => {
    const v = s301View();
    dragView(v, 0, 10_000);
    expect(v.pitch).toBe(PITCH_MAX);
    dragView(v, 0, -10_000);
    expect(v.pitch).toBe(PITCH_MIN);
    expect([PITCH_MIN, PITCH_MAX]).toEqual([20, 70]);
    dragView(v, 700, 0); // 210 degrees one way
    expect(v.yaw).toBeCloseTo(150, 9);
    expect(v.yaw).toBeGreaterThan(-180);
    expect(v.yaw).toBeLessThanOrEqual(180);
  });

  it("S304-AC5: a drag that is not a finite number changes nothing", () => {
    const v = s301View();
    for (const [dx, dy] of [
      [NaN, 0],
      [0, Infinity],
      [-Infinity, 3],
    ]) {
      dragView(v, dx, dy);
      expect(v).toEqual(s301View());
    }
  });

  it("S304-AC5: Q and E turn at 90 degrees a second, R and F tilt at 45, by time", () => {
    const v = s301View();
    const k = newViewKeys();
    k.left = true;
    keyView(v, k, 0.5);
    expect(v.yaw).toBeCloseTo(45, 9);
    k.left = false;
    k.right = true;
    keyView(v, k, 1);
    expect(v.yaw).toBeCloseTo(-45, 9);
    k.right = false;
    k.up = true;
    keyView(v, k, 0.2);
    expect(v.pitch).toBeCloseTo(59, 9);
    k.up = false;
    k.down = true;
    keyView(v, k, 10);
    expect(v.pitch).toBe(PITCH_MIN);
  });

  it("S304-AC5: the keys are Q, E, R, F, + and - by their place on the board, main and number keys", () => {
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

  it("S304-AC7: + and - zoom by 1.6 times a second, kept in 0.6 to 1.6", () => {
    const v = s301View();
    const k = newViewKeys();
    k.further = true;
    keyView(v, k, 0.5);
    expect(v.zoom).toBeCloseTo(Math.sqrt(1.6), 9);
    keyView(v, k, 10);
    expect(v.zoom).toBe(ZOOM_MAX);
    k.further = false;
    k.closer = true;
    keyView(v, k, 10);
    expect(v.zoom).toBe(ZOOM_MIN);
    expect([ZOOM_MIN, ZOOM_MAX]).toEqual([0.6, 1.6]);
  });

  it("S304-AC7: the wheel: up comes closer, each 100 px is 10 %, kept in 0.6 to 1.6; pinch apart comes closer", () => {
    const v = s301View();
    wheelZoom(v, -100);
    expect(v.zoom).toBeCloseTo(1 / 1.1, 9);
    wheelZoom(v, 200);
    expect(v.zoom).toBeCloseTo(1.1, 9);
    wheelZoom(v, 100_000);
    expect(v.zoom).toBe(ZOOM_MAX);
    wheelZoom(v, -100_000);
    expect(v.zoom).toBe(ZOOM_MIN);
    const p = s301View();
    pinchZoom(p, 100, 125);
    expect(p.zoom).toBeCloseTo(0.8, 9);
  });

  it("S304-AC7: wheel lines and pages count as 16 and 400 pixels", () => {
    expect(wheelPixels(-100, 0)).toBe(-100);
    expect(wheelPixels(3, 1)).toBe(48);
    expect(wheelPixels(-1, 2)).toBe(-400);
  });

  it("S304-AC7: a wheel or pinch that is not a usable number changes nothing", () => {
    const v = s301View();
    wheelZoom(v, NaN);
    pinchZoom(v, 0, 100);
    pinchZoom(v, 100, -1);
    pinchZoom(v, Infinity, 100);
    expect(v).toEqual(s301View());
  });

  it("S304-AC9: the view has no glide: with no input, frame after frame, nothing changes", () => {
    const v = s301View();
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
    const v = s301View();
    const k = newViewKeys();
    expect(dragView(v, 1, 1)).toBe(v);
    expect(keyView(v, k, 0.1)).toBe(v);
    expect(wheelZoom(v, 1)).toBe(v);
    expect(pinchZoom(v, 1, 2)).toBe(v);
    expect(resetView(v)).toBe(v);
  });
});
