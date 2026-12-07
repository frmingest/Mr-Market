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
} as const;
