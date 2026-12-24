// Whether points are on the screen (S103 plan decision 5): the camera CameraRig sets for a still hero and a view, with
// S310's offset, aim and field of view. Pure, no three. It asks about the screen's edges only, not what hides what.
import { cameraOffset, FOCUS_HEIGHT, FOV, lookUpHeight, type Vec3 } from "./cameraFit";
import type { View } from "./view";

/** True only when every point is on a screen of this width over height. No point, or an unknown number, is false. */
export function inView(points: readonly Vec3[], hero: { readonly x: number; readonly z: number }, view: Readonly<View>, aspect: number): boolean {
  if (points.length === 0 || !(Number.isFinite(aspect) && aspect > 0)) return false;
  const eye = cameraOffset(view, { x: 0, y: 0, z: 0 });
  eye.x += hero.x;
  eye.y += FOCUS_HEIGHT;
  eye.z += hero.z;
  // Forward to the aim, right level with the ground, up square to both: three's lookAt.
  const f = unit(hero.x - eye.x, FOCUS_HEIGHT + lookUpHeight(view.pitch, view.distance) - eye.y, hero.z - eye.z);
  const r = unit(-f.z, 0, f.x);
  const u = { x: r.y * f.z - r.z * f.y, y: r.z * f.x - r.x * f.z, z: r.x * f.y - r.y * f.x };
  const tall = Math.tan((FOV * Math.PI) / 360);
  return points.every((p) => {
    const d = { x: p.x - eye.x, y: p.y - eye.y, z: p.z - eye.z };
    const depth = dot(d, f);
    return depth > 0 && Math.abs(dot(d, u)) <= depth * tall && Math.abs(dot(d, r)) <= depth * tall * aspect;
  });
}

const dot = (a: Vec3, b: Vec3): number => a.x * b.x + a.y * b.y + a.z * b.z;

function unit(x: number, y: number, z: number): Vec3 {
  const n = Math.hypot(x, y, z);
  return { x: x / n, y: y / n, z: z / n };
}
