import { describe, expect, it } from "vitest";
import { FOCUS_HEIGHT, type Vec3 } from "./cameraFit";
import { CAMERA_MARGIN, clearShare, heroHiddenAt, holdShare, type Tall } from "./cameraClear";

const head = (x: number, z: number): Vec3 => ({ x, y: FOCUS_HEIGHT, z });
const at = (h: Vec3, cam: Vec3, t: number): Vec3 => ({ x: h.x + (cam.x - h.x) * t, y: h.y + (cam.y - h.y) * t, z: h.z + (cam.z - h.z) * t });
const wall: Tall = { minX: -5, maxX: 5, minZ: 4, maxZ: 5, h: 6 };

describe("S310-AC13: a wall, castle or tower brings the camera closer", () => {
  it("S310-AC13: stops short of a box, a turned box and a disc by the margin", () => {
    const h = head(0, 0);
    const cam = { x: 0, y: 1.5, z: 10 };
    expect(at(h, cam, clearShare(h, cam, [wall])).z).toBeCloseTo(4 - CAMERA_MARGIN, 6);
    const turned: Tall = { kind: "turned", x: 0, z: 4.5, w: 1, d: 10, angle: Math.PI / 2, h: 6 };
    expect(at(h, cam, clearShare(h, cam, [turned])).z).toBeCloseTo(4 - CAMERA_MARGIN, 6);
    const disc: Tall = { kind: "disc", x: 0, z: 6, r: 2, h: 6 };
    expect(at(h, cam, clearShare(h, cam, [disc])).z).toBeCloseTo(4 - CAMERA_MARGIN, 6);
    expect(clearShare(h, cam, [{ ...disc, x: 9 }, wall])).toBeCloseTo(clearShare(h, cam, [wall]), 9); // the nearest wins
  });

  it("S310-AC13: heights matter: a line over the top is not pulled, and nothing or nothing in the way is 1", () => {
    const h = head(0, 0);
    expect(clearShare(h, { x: 0, y: 30, z: 10 }, [wall])).toBe(1);
    expect(clearShare(h, { x: 0, y: 1.5, z: -10 }, [wall])).toBe(1);
    expect(clearShare(h, { x: 0, y: 1.5, z: 10 }, [])).toBe(1);
    expect(clearShare(h, { x: 0, y: 1.5, z: 3 }, [wall])).toBe(1); // ends before it
  });

  it("S310-AC13: nearer than 1.2 m the hero is not drawn", () => {
    expect(heroHiddenAt(1.19)).toBe(true);
    expect(heroHiddenAt(1.2)).toBe(false);
  });

  it("S310-AC13: in at once, out eased; at once both ways under reduced or unknown motion", () => {
    expect(holdShare(1, 0.3, 1 / 60, false)).toBe(0.3);
    const out = holdShare(0.3, 1, 1 / 60, false);
    expect(out).toBeGreaterThan(0.3);
    expect(out).toBeLessThan(0.4);
    expect(holdShare(0.3, 1, 1 / 60, true)).toBe(1);
    expect(holdShare(0.3, 1, 1 / 60, undefined)).toBe(1);
    expect(holdShare(0.3, 1, Number.NaN, false)).toBe(0.3);
  });
});
