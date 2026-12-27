// Where things stand in a town (S319 plan decision 3). Pure, no three. Metres, origin at the centre, +x east, +z
// south. Each town fills one, as one fixed object; what reads it takes it as an argument or a prop.
import type { Box } from "../move/mover";

export interface Spot {
  readonly x: number;
  readonly z: number;
}

/** A square-on footprint: its centre, `w` along x and `d` along z. */
export interface FootSpot extends Spot {
  readonly w: number;
  readonly d: number;
}

/** Quarter turns about the upright: 0 faces south (+z), 1 east, 2 north, 3 west. */
export type QuarterTurn = 0 | 1 | 2 | 3;

/** The bookcase. `w` runs along its shelf and `d` front to back, in its own frame: footprintOf gives the ground it takes. */
export interface LibrarySpot extends FootSpot {
  readonly quarter: QuarterTurn;
}

/** The stalls: rows of `perRow` along x, filled in `rows` order. `first` is the first stall's x, `step` the next one's way. */
export interface StallRows {
  readonly first: number;
  readonly step: number;
  /** Each row's z. */
  readonly rows: readonly number[];
  readonly perRow: number;
  readonly w: number;
  readonly d: number;
}

/** The four figures. The yard's own list (places/practice-yard/people.ts) imports no more than the mover, so it says
 * them again; the compiler holds its list to this one. */
export type PersonId = "guard" | "scout" | "oracle" | "partner";

/** `turn` is radians about the upright, 0 facing south (+z). */
export interface PersonSpot extends Spot {
  /** Also the figure's node in people.glb. */
  readonly id: PersonId;
  readonly turn: number;
}

export interface TowerSpots {
  /** One place per tower, in the answer's order. Towers past the last place are not drawn. */
  readonly places: readonly Spot[];
  /** How large towers and their footprints are, against the yard's. */
  readonly scale: 1 | 2;
}

export interface TownSpots {
  /** Where the hero starts; `heading` is radians, 0 facing south (+z). */
  readonly arrival: Spot & { readonly heading: number };
  readonly cart: FootSpot;
  readonly bell: FootSpot;
  /** The marketplace hall. */
  readonly market: FootSpot;
  readonly stalls: StallRows;
  readonly library: LibrarySpot;
  readonly people: readonly PersonSpot[];
  readonly towers: TowerSpots;
}

/** The ground a turned thing takes: a quarter turn swaps its sides. */
export function footprintOf({ x, z, w, d, quarter }: LibrarySpot): FootSpot {
  return quarter % 2 === 0 ? { x, z, w, d } : { x, z, w: d, d: w };
}

export function boxOf({ x, z, w, d }: FootSpot): Box {
  return { minX: x - w / 2, maxX: x + w / 2, minZ: z - d / 2, maxZ: z + d / 2 };
}
