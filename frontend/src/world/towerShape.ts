// The keep a known tower is drawn as (S307-AC1 to AC4, plan decisions 1 to 4). Pure, no three. Metres.
// A keep is a stone plinth, a shaft, a crown band and battlements, with a door on its south face (+z, toward the
// spawn). Its top is the size height exactly, and it fits inside the tower's 1.6 m collider. The battlements say the
// wall word a second way, by shape (3d-world rule 20): whole for the three strong words, gaps for timber, broken
// for rotted, none for a company with no walls to judge. A fog tower is never a keep: it stays the plain haze.
import type { PlacedTower } from "./towerLayout";
import { FOOTPRINT } from "./towerLayout";
import type { TowerLookToken } from "./towerLooks";

export const PLINTH = { side: FOOTPRINT, height: 0.2 } as const;
export const SHAFT_SIDE = 1.36;
export const BAND = { side: 1.5, height: 0.25 } as const;
export const MERLON = { side: 0.3, height: 0.3 } as const;
export const DOOR = { width: 0.46, height: 0.7, depth: 0.04 } as const;

/** How whole the battlements are. */
export type CrownKind = "whole" | "gapped" | "broken" | "flat";

const CROWN_OF: Record<Exclude<TowerLookToken, "fog">, CrownKind> = {
  wallBasalt: "whole",
  wallGranite: "whole",
  wallBrick: "whole",
  wallTimber: "gapped",
  wallRotted: "broken",
  wallNotApplicable: "flat",
};

export function crownKind(look: TowerLookToken): CrownKind | null {
  return look === "fog" ? null : CROWN_OF[look];
}

/**
 * Battlement places on the band's top, as offsets from the tower's centre. Corners first, then the middle of each
 * side. Whole has all eight; gapped loses the east and west middles; broken keeps three corners. Fixed, no seed.
 */
const HALF = (BAND.side - MERLON.side) / 2;
const ALL_MERLONS: ReadonlyArray<readonly [number, number]> = [
  [-HALF, -HALF],
  [HALF, -HALF],
  [HALF, HALF],
  [-HALF, HALF],
  [0, -HALF],
  [HALF, 0],
  [0, HALF],
  [-HALF, 0],
];
const KEEP: Record<CrownKind, readonly number[]> = {
  whole: [0, 1, 2, 3, 4, 5, 6, 7],
  gapped: [0, 1, 2, 3, 4, 6],
  broken: [0, 2, 3],
  flat: [],
};

export function merlons(kind: CrownKind): ReadonlyArray<readonly [number, number]> {
  return KEEP[kind].map((i) => ALL_MERLONS[i]);
}

/** One keep's parts, in world metres. `y` values are the bottom of each part. */
export interface KeepParts {
  readonly crown: CrownKind;
  readonly shaft: { readonly bottom: number; readonly height: number };
  readonly band: { readonly bottom: number };
  /** Battlement bottoms sit on the band; empty for a flat crown. */
  readonly top: number;
  readonly door: { readonly bottom: number; readonly height: number };
}

export function keepParts(t: Pick<PlacedTower, "look" | "height">): KeepParts | null {
  const crown = crownKind(t.look);
  if (crown === null) return null;
  const merlonH = crown === "flat" ? 0 : MERLON.height;
  const bandBottom = t.height - merlonH - BAND.height;
  const shaftBottom = PLINTH.height;
  const shaftHeight = bandBottom - shaftBottom;
  // The door never reaches the band: on the smallest keep it shrinks to fit under it with a 0.05 m lintel.
  const doorHeight = Math.min(DOOR.height, shaftHeight - 0.05);
  return {
    crown,
    shaft: { bottom: shaftBottom, height: round(shaftHeight) },
    band: { bottom: round(bandBottom) },
    top: round(t.height),
    door: { bottom: shaftBottom, height: round(doorHeight) },
  };
}

/** Which instanced batch each part of each tower goes in (plan decision 4). At most seven batches for any town. */
export interface KeepBatches {
  readonly shafts: readonly PlacedTower[];
  readonly crowns: Readonly<Record<CrownKind, readonly PlacedTower[]>>;
  readonly haze: readonly PlacedTower[];
}

export const CROWN_KINDS: readonly CrownKind[] = ["whole", "gapped", "broken", "flat"];

export function keepBatches(placed: readonly PlacedTower[]): KeepBatches {
  const shafts: PlacedTower[] = [];
  const haze: PlacedTower[] = [];
  const crowns: Record<CrownKind, PlacedTower[]> = { whole: [], gapped: [], broken: [], flat: [] };
  for (const t of placed) {
    const kind = crownKind(t.look);
    if (kind === null) haze.push(t);
    else {
      shafts.push(t);
      crowns[kind].push(t);
    }
  }
  return { shafts, crowns, haze };
}

/** How many draws the towers take: shafts and bases (one each, when any keep stands), crowns in use, haze. */
export function batchCount(b: KeepBatches): number {
  const keeps = b.shafts.length > 0 ? 2 : 0;
  return keeps + CROWN_KINDS.filter((k) => b.crowns[k].length > 0).length + (b.haze.length > 0 ? 1 : 0);
}

const round = (n: number): number => Math.round(n * 1000) / 1000;

/** Fog haze shade (S308-AC2, plan decision 3): opaque enough at the ground to read as fog, thin at the top. */
export const HAZE_FOOT_ALPHA = 0.55;
export const HAZE_TOP_ALPHA = 0.15;

/** The haze's opacity at a share of its height, 0 the ground and 1 its top; evenly between, clamped outside. */
export function hazeAlpha(share: number): number {
  const t = Number.isFinite(share) ? Math.min(1, Math.max(0, share)) : 0;
  return round(HAZE_FOOT_ALPHA + (HAZE_TOP_ALPHA - HAZE_FOOT_ALPHA) * t);
}
