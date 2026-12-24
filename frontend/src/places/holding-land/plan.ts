// A company's land as data (S103 plan decision 4): pure, no three. Metres. Origin at the centre, +x east, +z south.
// The yard's shape (size, wall, spawn, boxes), so the same wall, ground and mover code reads it.

export interface LandBox {
  readonly x: number; // centre
  readonly z: number;
  readonly w: number; // size along x
  readonly d: number; // size along z
}

export interface LandSpot extends LandBox {
  readonly id: "door" | "stone" | "cart" | "gate";
}

export const landPlan = {
  size: 32,
  wall: { height: 1.2, thickness: 0.5 },
  spawn: { x: 0, z: 10 },
  /** The yard's tower, `scale` times as large (plan decision 6). */
  keep: { x: 0, z: -10, scale: 1.5 },
  stone: { x: -3.6, z: 0, w: 1.2, d: 0.8 },
  cart: { x: 3.6, z: 1, w: 2.4, d: 1.6 },
  /** On the south edge: two posts, no arch, so the hero stays in a phone's view. `apart` is centre to centre. */
  gate: { x: 0, z: 16, apart: 2.4, post: 0.4, postHeight: 1.4 },
  /** The camera's tilt on arrival, radians (plan decision 5): lower than the yard's, so a great keep's top shows. */
  startPitch: 0.2,
} as const;

function known(keepSide: number): number {
  if (!(Number.isFinite(keepSide) && keepSide > 0)) throw new Error(`land: keep side must be above 0, got ${keepSide}`);
  return keepSide;
}

/** The four spots, as the ground each one covers. `keepSide` is the drawn keep's side: the tower's, times the scale. */
export function landSpots(keepSide: number): readonly LandSpot[] {
  const side = known(keepSide);
  const { keep, stone, cart, gate } = landPlan;
  return [
    { id: "door", x: keep.x, z: keep.z, w: side, d: side },
    { id: "stone", ...stone },
    { id: "cart", ...cart },
    { id: "gate", x: gate.x, z: gate.z, w: gate.apart + gate.post, d: gate.post },
  ];
}

/** What the hero cannot walk through, inside the wall: the keep, the stone, the cart and the gate's two posts. */
export function landColliders(keepSide: number): readonly LandBox[] {
  const side = known(keepSide);
  const { keep, stone, cart, gate } = landPlan;
  const post = (dir: -1 | 1): LandBox => ({ x: gate.x + (dir * gate.apart) / 2, z: gate.z, w: gate.post, d: gate.post });
  return [{ x: keep.x, z: keep.z, w: side, d: side }, stone, cart, post(-1), post(1)];
}
