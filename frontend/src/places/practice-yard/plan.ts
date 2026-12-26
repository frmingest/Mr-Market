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
    // Drawn back from z = -7.5 to -7, so the north pile clears the rings of the fourth tower row (S112-AC5).
    { x: -8, z: -5.75, w: 4, d: 2.5 },
    { x: 9, z: 7, w: 3, d: 5 },
  ] as readonly BoxCollider[],
  spawn: { x: 0, z: 10 },
  /** Mr Market's cart (S101 plan decision 6): a few steps ahead of the spawn, in the arrival view; its footprint is a collider. */
  cart: { x: 2, z: 7, w: 2.4, d: 1.6 },
  /** The storm bell (S111 plan decision 6): right of the path behind the cart. It stands in every town. */
  bell: { x: 4.4, z: 3, w: 1.2, d: 0.8 },
  /** The marketplace hall (S109 plan decision 11): left of the path, in the arrival view. Drawn in the real town only. */
  market: { x: -6.2, z: 1, w: 4.4, d: 3.2 },
  /** Its stalls: two rows of six west of the hall, filled from the hall's end of the south row. `first` is the first stall's centre. */
  marketStalls: { first: -10.2, step: -1.35, rows: [4.3, -0.2], perRow: 6, w: 1.1, d: 0.9 },
  /** The library (S110 plan decision 8): right of the path, its shelf facing the way he comes. Drawn in the real town only. */
  library: { x: 8, z: -0.4, w: 4.8, d: 1.8 },
} as const;
