// From Aladdin frontend/src/game3d/modelFit.ts (S303-T1, plan decision 3); the slot list and yaw table are left behind.
/**
 * Fitting a model into the yard. Pure maths, no three.js.
 * A model arrives in any size and off-centre, so it is scaled to a set height, centred on its spot and stood on the ground.
 */

export interface Vec3 {
  x: number;
  y: number;
  z: number;
}

export interface Fit {
  scale: number;
  /** Where to put the (already scaled) model so its feet touch the ground at the middle of its spot. */
  offset: [number, number, number];
}

/** Scale to `height`, centre on x and z, feet at y = 0. An empty or flat box fits as "leave alone". */
export function fitToHeight(min: Vec3, max: Vec3, height: number): Fit {
  const h = max.y - min.y;
  if (!Number.isFinite(h) || h <= 1e-6 || height <= 0) return { scale: 1, offset: [0, 0, 0] };
  const scale = height / h;
  return {
    scale,
    offset: [(-(min.x + max.x) / 2) * scale, -min.y * scale, (-(min.z + max.z) / 2) * scale],
  };
}
