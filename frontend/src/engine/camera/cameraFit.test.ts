import { describe, expect, it } from "vitest";
import { FIT_RADIUS, PITCH_DEG, cameraOffset, followStep, frameShare } from "./cameraFit";
import { newView } from "./view";

const FOV = 50; // degrees, vertical

/** Is a circle of FIT_RADIUS around the figure inside the frame, side to side and top to bottom? */
function inView(offset: { x: number; y: number; z: number }, aspect: number): boolean {
  const dist = Math.hypot(offset.x, offset.y, offset.z);
  const half = (FOV / 2) * (Math.PI / 180);
  const vTan = Math.tan(half);
  const hTan = vTan * aspect;
  return FIT_RADIUS / dist <= Math.min(vTan, hTan) + 1e-9;
}

describe("camera fit", () => {
  it("S301-AC2: the figure and its surround stay in view at 390 x 844", () => {
    const o = { x: 0, y: 0, z: 0 };
    cameraOffset(390 / 844, FOV, o);
    expect(inView(o, 390 / 844)).toBe(true);
  });

  it("S301-AC2: and in landscape, square and very wide frames", () => {
    for (const aspect of [1, 16 / 9, 21 / 9, 844 / 390, 0.3]) {
      const o = { x: 0, y: 0, z: 0 };
      cameraOffset(aspect, FOV, o);
      expect(inView(o, aspect)).toBe(true);
    }
  });

  it("S301-AC2: portrait stands further back than landscape", () => {
    const p = { x: 0, y: 0, z: 0 };
    const l = { x: 0, y: 0, z: 0 };
    cameraOffset(390 / 844, FOV, p);
    cameraOffset(16 / 9, FOV, l);
    expect(Math.hypot(p.x, p.y, p.z)).toBeGreaterThan(Math.hypot(l.x, l.y, l.z));
  });

  it("S301-AC2: the offset is behind and above, never below ground", () => {
    const o = { x: 1, y: 1, z: 1 };
    cameraOffset(1, FOV, o);
    expect(o.x).toBe(0);
    expect(o.y).toBeGreaterThan(0);
    expect(o.z).toBeGreaterThan(0);
  });

  it("S301-AC2: a zero, negative or non-finite aspect still gives a sane offset", () => {
    for (const a of [0, -1, Number.NaN, Number.POSITIVE_INFINITY]) {
      const o = { x: 0, y: 0, z: 0 };
      cameraOffset(a, FOV, o);
      expect(Number.isFinite(o.y) && Number.isFinite(o.z)).toBe(true);
      expect(o.y).toBeGreaterThan(0);
    }
  });
});

describe("camera follow", () => {
  it("S301-AC2: the camera eases toward the figure, never past it", () => {
    const cam = { x: 0, z: 0 };
    const target = { x: 10, z: -4 };
    let last = 0;
    for (let i = 0; i < 20; i++) {
      followStep(cam, target, 1 / 60, 6);
      expect(cam.x).toBeGreaterThan(last);
      expect(cam.x).toBeLessThanOrEqual(10);
      last = cam.x;
    }
    for (let i = 0; i < 600; i++) followStep(cam, target, 1 / 60, 6);
    expect(cam.x).toBeCloseTo(10, 4);
    expect(cam.z).toBeCloseTo(-4, 4);
  });

  it("S301-AC2: follow does not depend on the frame rate", () => {
    const a = { x: 0, z: 0 };
    const b = { x: 0, z: 0 };
    const t = { x: 10, z: 0 };
    for (let i = 0; i < 60; i++) followStep(a, t, 1 / 60, 6);
    for (let i = 0; i < 144; i++) followStep(b, t, 1 / 144, 6);
    expect(a.x).toBeCloseTo(b.x, 6);
  });

  it("S301-AC2: no time, a bad time or a huge frame never overshoots or breaks", () => {
    const cam = { x: 1, z: 1 };
    const t = { x: 5, z: 5 };
    followStep(cam, t, 0, 6);
    followStep(cam, t, -1, 6);
    followStep(cam, t, Number.NaN, 6);
    expect(cam).toEqual({ x: 1, z: 1 });
    followStep(cam, t, 100, 6);
    expect(cam.x).toBeLessThanOrEqual(5);
    expect(cam.x).toBeGreaterThan(4.99);
  });

  it("S304-AC5: a view at S301's 50 degrees and zoom 1, turned 0, gives exactly S301's offset", () => {
    for (const aspect of [390 / 844, 1, 16 / 9]) {
      const a = { x: 0, y: 0, z: 0 };
      const b = { x: 0, y: 0, z: 0 };
      cameraOffset(aspect, FOV, a);
      cameraOffset(aspect, FOV, b, { yaw: 0, pitch: PITCH_DEG, zoom: 1 });
      expect(b).toEqual(a);
    }
  });

  it("S308-AC1: a point behind the camera has no place in the frame", () => {
    expect(frameShare(1, FOV, newView(1), { x: 0, z: 10 }, { x: 0, y: 0, z: 60 })).toBeNull();
  });

  it("S304-AC5: the view turns the offset round the figure, tilts it and keeps its distance times the zoom", () => {
    const base = { x: 0, y: 0, z: 0 };
    cameraOffset(1, FOV, base);
    const d0 = Math.hypot(base.x, base.y, base.z);
    const o = { x: 0, y: 0, z: 0 };
    cameraOffset(1, FOV, o, { yaw: 90, pitch: 50, zoom: 1 });
    expect(o.x).toBeCloseTo(base.z, 9); // a quarter turn left puts the camera on +x
    expect(o.z).toBeCloseTo(0, 9);
    expect(o.y).toBeCloseTo(base.y, 9);
    cameraOffset(1, FOV, o, { yaw: -30, pitch: 20, zoom: 1.6 });
    expect(Math.hypot(o.x, o.y, o.z)).toBeCloseTo(d0 * 1.6, 9);
    expect(Math.atan2(o.y, Math.hypot(o.x, o.z)) * (180 / Math.PI)).toBeCloseTo(20, 9);
    expect(o.x).toBeLessThan(0); // yaw below 0: the camera has swung left
  });

  it("S304-AC7: the camera always looks at the figure, so it stays mid-frame at any zoom, in portrait too", () => {
    // The rig aims at the figure; zooming out keeps FIT_RADIUS in frame, zooming in keeps the figure at the centre.
    for (const zoom of [1, 1.6]) {
      const o = { x: 0, y: 0, z: 0 };
      cameraOffset(390 / 844, FOV, o, { yaw: 123, pitch: 20, zoom });
      expect(inView(o, 390 / 844)).toBe(true);
    }
  });
});
