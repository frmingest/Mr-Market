// The practice yard as data: pure, no three. Metres. Origin at the centre, +x east, +z south.
export interface BoxCollider {
  x: number; // centre
  z: number;
  w: number; // size along x
  d: number; // size along z
}

export const yardPlan = {
  size: 40,
  wall: { height: 1.2, thickness: 0.5 },
  colliders: [
    { x: -8, z: -6, w: 4, d: 3 },
    { x: 9, z: 7, w: 3, d: 5 },
  ] as readonly BoxCollider[],
  spawn: { x: 0, z: 10 },
  /** Mr Market's cart (S101 plan decision 6): a few steps ahead of the spawn, in the arrival view; its footprint is a collider. */
  cart: { x: 2, z: 7, w: 2.4, d: 1.6 },
} as const;
