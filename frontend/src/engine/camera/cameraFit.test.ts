import { describe, expect, it } from "vitest";
import { FOCUS_HEIGHT, FOLLOW_RATE, FOV, cameraOffset, focusHeight, followStep, lookUpHeight, placeCamera, type Vec3 } from "./cameraFit";
import { CAMERA_PITCH_MIN, DISTANCE_MAX, PITCH_MAX, PITCH_MIN, newView, type View } from "./view";

const v3 = (): Vec3 => ({ x: 0, y: 0, z: 0 });

/**
 * Where a point lands in the frame of a camera at `cam` looking at `look`: shares of the width and height, 0 at the
 * left and bottom, 1 at the right and top. Null if the point is behind the camera. A test helper, as three's camera.
 */
function frameShare(aspect: number, cam: Vec3, look: Vec3, p: Vec3): { x: number; y: number } | null {
  const norm = (a: Vec3) => {
    const l = Math.hypot(a.x, a.y, a.z) || 1;
    return { x: a.x / l, y: a.y / l, z: a.z / l };
  };
  const dot = (a: Vec3, b: Vec3) => a.x * b.x + a.y * b.y + a.z * b.z;
  const f = norm({ x: look.x - cam.x, y: look.y - cam.y, z: look.z - cam.z });
  const r = norm({ x: -f.z, y: 0, z: f.x });
  const u = { x: r.y * f.z - r.z * f.y, y: r.z * f.x - r.x * f.z, z: r.x * f.y - r.y * f.x };
  const rel = { x: p.x - cam.x, y: p.y - cam.y, z: p.z - cam.z };
  const depth = dot(rel, f);
  if (!(depth > 0)) return null;
  const t = Math.tan((FOV * Math.PI) / 360);
  return { x: (dot(rel, r) / (depth * t * aspect) + 1) / 2, y: (dot(rel, u) / (depth * t) + 1) / 2 };
}

/** The camera and its aim for a hero at the origin, as the rig places them once settled. */
function rig(view: View): { cam: Vec3; look: Vec3 } {
  const o = cameraOffset(view, v3());
  return {
    cam: { x: o.x, y: FOCUS_HEIGHT + o.y, z: o.z },
    look: { x: 0, y: FOCUS_HEIGHT + lookUpHeight(view.pitch, view.distance), z: 0 },
  };
}

describe("camera", () => {
  it("S310-AC7: a visit starts behind the hero, 0.45 rad up, 7 m away, aimed 1.5 m up, 60 degrees", () => {
    expect([FOV, FOCUS_HEIGHT]).toEqual([60, 1.5]);
    const { cam, look } = rig(newView(16 / 9));
    expect(cam.x).toBeCloseTo(0, 12);
    expect(cam.z).toBeCloseTo(7 * Math.cos(0.45), 12);
    expect(cam.y).toBeCloseTo(1.5 + 7 * Math.sin(0.45), 12);
    expect(look).toEqual({ x: 0, y: 1.5, z: 0 });
  });

  it("S301-AC2: the start view keeps the hero in frame in portrait, square and wide (rule 46)", () => {
    for (const aspect of [390 / 844, 0.3, 1, 16 / 9, 21 / 9]) {
      const { cam, look } = rig(newView(aspect));
      // the hero's feet and head, and a metre either side of it
      for (const p of [
        { x: 0, y: 0, z: 0 },
        { x: 0, y: 1.6, z: 0 },
        { x: -1, y: 0.8, z: 0 },
        { x: 1, y: 0.8, z: 0 },
      ]) {
        const s = frameShare(aspect, cam, look, p)!;
        expect(s.x, `aspect ${aspect}`).toBeGreaterThan(0);
        expect(s.x).toBeLessThan(1);
        expect(s.y).toBeGreaterThan(0);
        expect(s.y).toBeLessThan(1);
      }
    }
  });

  it("S310-AC4: below 0.05 the camera height holds and the aim lifts", () => {
    const low = rig({ yaw: 0, pitch: CAMERA_PITCH_MIN, distance: 7 });
    expect(lookUpHeight(CAMERA_PITCH_MIN, 7)).toBe(0);
    expect(lookUpHeight(0.45, 7)).toBe(0);
    let prev = 0;
    for (const pitch of [0, -0.5, -1, PITCH_MIN]) {
      const r = rig({ yaw: 0, pitch, distance: 7 });
      expect(r.cam.y).toBeCloseTo(low.cam.y, 12);
      expect(r.cam.z).toBeCloseTo(low.cam.z, 12);
      expect(r.look.y - FOCUS_HEIGHT).toBeGreaterThan(prev);
      prev = r.look.y - FOCUS_HEIGHT;
    }
    // at -1.4 the aim looks up past level by 1.45 rad: a tall keep at the hero's feet is in view
    const up = rig({ yaw: 0, pitch: PITCH_MIN, distance: 3 });
    expect(Math.atan2(up.look.y - up.cam.y, up.cam.z)).toBeCloseTo(-PITCH_MIN + CAMERA_PITCH_MIN, 9);
  });

  it("S310-AC4: the offset turns round the hero, keeps its distance and never goes under the camera's lowest angle", () => {
    const o = v3();
    cameraOffset({ yaw: Math.PI / 2, pitch: 0.45, distance: 7 }, o);
    expect(o.x).toBeCloseTo(7 * Math.cos(0.45), 12);
    expect(o.z).toBeCloseTo(0, 12);
    for (const pitch of [PITCH_MIN, -0.2, 0.05, 0.45, PITCH_MAX]) {
      cameraOffset({ yaw: -2.1, pitch, distance: DISTANCE_MAX }, o);
      expect(Math.hypot(o.x, o.y, o.z)).toBeCloseTo(DISTANCE_MAX, 9);
      expect(o.y).toBeGreaterThanOrEqual(DISTANCE_MAX * Math.sin(CAMERA_PITCH_MIN) - 1e-12);
    }
    const same = v3();
    expect(cameraOffset(newView(1), same)).toBe(same);
  });
});

describe("camera follow", () => {
  it("S311-AC5: the focus follows the hero's height; reduced or unknown motion keeps it at 1.5", () => {
    expect(focusHeight(0, false)).toBe(1.5);
    expect(focusHeight(1.375, false)).toBe(2.875);
    expect(focusHeight(1.375, true)).toBe(1.5);
    expect(focusHeight(1.375, undefined)).toBe(1.5);
  });
  it("S310-AC8: the camera eases at 14 a second: 1 - e^(-14 t) of the gap", () => {
    expect(FOLLOW_RATE).toBe(14);
    const cam = v3();
    const target = { x: 10, y: 4, z: -4 };
    followStep(cam, target, 0.1);
    const k = 1 - Math.exp(-1.4);
    expect(cam.x).toBeCloseTo(10 * k, 12);
    expect(cam.y).toBeCloseTo(4 * k, 12);
    expect(cam.z).toBeCloseTo(-4 * k, 12);
    for (let i = 0; i < 600; i++) followStep(cam, target, 1 / 60);
    expect(cam.x).toBeCloseTo(10, 6);
    expect(cam.x).toBeLessThanOrEqual(10);
  });

  it("S310-AC8: follow does not depend on the frame rate", () => {
    const a = v3();
    const b = v3();
    const t = { x: 5, y: 2, z: 5 };
    for (let i = 0; i < 6; i++) followStep(a, t, 1 / 60);
    for (let i = 0; i < 12; i++) followStep(b, t, 1 / 120);
    expect(a.x).toBeCloseTo(b.x, 9);
    expect(a.y).toBeCloseTo(b.y, 9);
  });

  it("S310-AC8: no time, a bad time or a huge frame never overshoots or breaks", () => {
    const cam = { x: 1, y: 1, z: 1 };
    const t = { x: 5, y: 5, z: 5 };
    followStep(cam, t, 0);
    followStep(cam, t, -1);
    followStep(cam, t, Number.NaN);
    expect(cam).toEqual({ x: 1, y: 1, z: 1 });
    followStep(cam, t, 100);
    expect(cam).toEqual({ x: 5, y: 5, z: 5 });
  });

  it("S310-AC8: reduced or unknown motion puts it in place each frame; a visit's first frame too (no fly-in)", () => {
    const t = { x: 3, y: 4, z: 5 };
    for (const reduced of [true, undefined]) expect(placeCamera(v3(), t, 1 / 60, reduced, false)).toEqual(t);
    expect(placeCamera(v3(), t, 1 / 60, false, true)).toEqual(t);
    const eased = placeCamera(v3(), t, 1 / 60, false, false);
    expect(eased.x).toBeCloseTo(3 * (1 - Math.exp(-14 / 60)), 12);
  });
});
