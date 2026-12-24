// S103-AC14: inView answers as the drawn camera would (S103 plan decision 5): checked against three's own projection.
import { PerspectiveCamera, Vector3 } from "three";
import { describe, expect, it } from "vitest";
import { cameraOffset, FOCUS_HEIGHT, FOV, lookUpHeight } from "./cameraFit";
import { inView } from "./inView";
import { newView, type View } from "./view";

const hero = { x: 1, z: 2 };

/** The camera as CameraRig sets it, asked through three. */
function threeSees(p: { x: number; y: number; z: number }, view: View, aspect: number): boolean {
  const cam = new PerspectiveCamera(FOV, aspect, 0.1, 200);
  const o = cameraOffset(view, { x: 0, y: 0, z: 0 });
  cam.position.set(hero.x + o.x, FOCUS_HEIGHT + o.y, hero.z + o.z);
  cam.lookAt(hero.x, FOCUS_HEIGHT + lookUpHeight(view.pitch, view.distance), hero.z);
  cam.updateMatrixWorld();
  cam.updateProjectionMatrix();
  const n = new Vector3(p.x, p.y, p.z).project(cam);
  return Math.abs(n.x) <= 1 && Math.abs(n.y) <= 1 && Math.abs(n.z) <= 1;
}

describe("S103 inView", () => {
  it("S103-AC14: it agrees with three's projection over a grid of points, views and screens", () => {
    let inside = 0;
    let outside = 0;
    for (const aspect of [1.6, 390 / 844]) {
      for (const view of [newView(aspect), { yaw: 1.1, pitch: 0.2, distance: 7 }, { yaw: 0, pitch: -0.6, distance: 5 }]) {
        for (let x = -24; x <= 24; x += 3.7) {
          for (let y = 0; y <= 16; y += 2.3) {
            for (let z = -24; z <= 24; z += 3.1) {
              const p = { x, y, z };
              const seen = inView([p], hero, view, aspect);
              expect(seen, `${x} ${y} ${z}`).toBe(threeSees(p, view, aspect));
              if (seen) inside += 1;
              else outside += 1;
            }
          }
        }
      }
    }
    expect(inside).toBeGreaterThan(100);
    expect(outside).toBeGreaterThan(100);
  });

  it("S103-AC14: one point outside, an empty list or an unknown number is never in view", () => {
    const view = newView(1.6);
    const ahead = { x: 1, y: 1.5, z: -5 };
    expect(inView([ahead], hero, view, 1.6)).toBe(true);
    expect(inView([ahead, { x: 500, y: 0, z: 0 }], hero, view, 1.6)).toBe(false);
    expect(inView([], hero, view, 1.6)).toBe(false);
    expect(inView([{ ...ahead, y: Number.NaN }], hero, view, 1.6)).toBe(false);
    for (const aspect of [Number.NaN, 0, -1, Number.POSITIVE_INFINITY]) expect(inView([ahead], hero, view, aspect)).toBe(false);
  });
});
