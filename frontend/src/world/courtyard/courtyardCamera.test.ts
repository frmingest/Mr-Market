// S310-AC13 in the courtyard: the camera against its wall, castle and towers.
import { describe, expect, it } from "vitest";
import { CAMERA_MARGIN, clearShare } from "../../engine/camera/cameraClear";
import { cameraOffset, FOCUS_HEIGHT, type Vec3 } from "../../engine/camera/cameraFit";
import { DISTANCE_MAX } from "../../engine/camera/view";
import { MOVER_RADIUS } from "../../engine/move/mover";
import { courtyardPlan, courtyardSpots, courtyardTall } from "../../places/courtyard/plan";
import { towerLayout, towersTall } from "../towerLayout";

const head = (x: number, z: number): Vec3 => ({ x, y: FOCUS_HEIGHT, z });
const behind = (h: Vec3, yaw: number, distance = DISTANCE_MAX, pitch = 0.45): Vec3 => {
  const o = cameraOffset({ yaw, pitch, distance }, { x: 0, y: 0, z: 0 });
  return { x: h.x + o.x, y: h.y + o.y, z: h.z + o.z };
};
const at = (h: Vec3, cam: Vec3, t: number): Vec3 => ({ x: h.x + (cam.x - h.x) * t, y: h.y + (cam.y - h.y) * t, z: h.z + (cam.z - h.z) * t });
describe("S310-AC13: the courtyard's wall, castle and towers", () => {
  it("S310-AC13: at the four spots of the courtyard the camera ends outside every tall solid", () => {
    for (const [x, z] of [[20.7, 48.5], [-52, 0], [-58, 0], [0, -34]] as const) {
      const h = head(x, z);
      let pulled = 0;
      for (let yaw = -Math.PI; yaw < Math.PI; yaw += 0.1) {
        const cam = behind(h, yaw);
        const share = clearShare(h, cam, courtyardTall);
        if (share < 1) pulled += 1;
        for (const t of [share * 0.999, share / 2]) {
          const p = at(h, cam, t);
          expect(clearShare(p, p, courtyardTall, CAMERA_MARGIN - 0.01), `${x},${z} yaw ${yaw}`).toBe(1);
        }
      }
      expect(pulled, `${x},${z}`).toBeGreaterThan(0);
    }
    expect(CAMERA_MARGIN).toBeLessThan(MOVER_RADIUS);
    expect(courtyardTall.filter((s) => s.h >= courtyardPlan.wall.height)).toHaveLength(courtyardTall.length - 1);
  });

  it("S310-AC13: just north of the marketplace its roof does not cover the view", () => {
    const { x, z, d } = courtyardSpots.market;
    const h = head(x, z - d / 2 - 0.6);
    const cam = { x, y: 3, z: z + 2 };
    const p = at(h, cam, clearShare(h, cam, courtyardTall));
    expect(p.z).toBeLessThan(z - d / 2);
  });

  it("S310-AC13: cheap with 32 towers", () => {
    const unread = { value: null };
    const towers = towerLayout(Array.from({ length: 32 }, (_, i) => ({ id: `c${i}`, size: unread, wall: unread })), courtyardSpots.towers).placed;
    const solids = [...courtyardTall, ...towersTall(towers, 2)];
    const h = head(0, 0);
    const cams = Array.from({ length: 100 }, (_, i) => behind(h, i / 16));
    const from = performance.now();
    for (let i = 0; i < 10_000; i += 1) clearShare(h, cams[i % 100]!, solids);
    expect(performance.now() - from, "under 0.1 ms a frame").toBeLessThan(1000);
  });
});
