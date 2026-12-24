// The keep every tower is drawn as (S307-AC1, AC2; S313-AC1 to AC7). Pure, no three. Metres.
// A keep is a stone plinth, a shaft, a crown band and battlements, with a door on its south face (+z, toward the
// spawn). Its top is the size height exactly, and it fits inside the tower's 1.6 m collider. The battlements say the
// wall word a second way, by shape (3d-world rule 20): whole for the three strong words, gaps for timber, broken
// for rotted, none for a company with no walls to judge. S313: a tower with an unknown is a keep too, and each unknown
// shows on its own part: a scaffold and mist at the foot for an unread wall, a cloud for an unknown size.
import type { PlacedTower } from "./towerLayout";
import { FOOTPRINT } from "./towerLayout";
import type { TowerLookToken } from "./towerLooks";

export const PLINTH = { side: FOOTPRINT, height: 0.2 } as const;
export const SHAFT_SIDE = 1.36;
export const BAND = { side: 1.5, height: 0.25 } as const;
export const MERLON = { side: 0.3, height: 0.3 } as const;
export const DOOR = { width: 0.46, height: 0.7, depth: 0.04 } as const;

/** How whole the battlements are. */
export type CrownKind = "whole" | "gapped" | "broken" | "flat" | "scaffold";

const CROWN_OF: Record<TowerLookToken, CrownKind> = {
  wallBasalt: "whole",
  wallGranite: "whole",
  wallBrick: "whole",
  wallTimber: "gapped",
  wallRotted: "broken",
  wallNotApplicable: "flat",
  wallUnsurveyed: "scaffold",
};

export function crownKind(look: TowerLookToken): CrownKind {
  return CROWN_OF[look];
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
  scaffold: [],
};

export function merlons(kind: CrownKind): ReadonlyArray<readonly [number, number]> {
  return KEEP[kind].map((i) => ALL_MERLONS[i]);
}

/**
 * How far each crown leans (S308-AC3, plan decision 4), in degrees about the north-south line, the west side high, so
 * the tilt shows from the south. Only a broken crown leans: from far off a tilt reads as broken where a gap may not.
 */
export const CROWN_LEAN_DEG: Readonly<Record<CrownKind, number>> = { whole: 0, gapped: 0, broken: 8, flat: 0, scaffold: 0 };

/** A crown's corner points across (x) and up (y), band bottom at y = 0, before any lean: the band and each battlement. */
export function crownCorners(kind: CrownKind): ReadonlyArray<readonly [number, number]> {
  const b = BAND.side / 2;
  const pts: Array<readonly [number, number]> = [
    [-b, 0],
    [b, 0],
    [-b, BAND.height],
    [b, BAND.height],
  ];
  const m = MERLON.side / 2;
  for (const [x] of merlons(kind)) {
    for (const dx of [-m, m]) pts.push([x + dx, BAND.height], [x + dx, BAND.height + MERLON.height]);
  }
  return pts;
}

export interface CrownLean {
  /** Turn about the north-south line, radians; positive raises the west (-x) side. */
  readonly angle: number;
  /** Shift across and down after the turn, so the crown is centred and its highest point is where a level one's is. */
  readonly dx: number;
  readonly dy: number;
  /** The leaned crown's extent across and up, after the shift (band bottom at y = 0 before the lean). */
  readonly minX: number;
  readonly maxX: number;
  readonly maxY: number;
  /** The x of the highest corner after the shift: west of the centre for a lean. */
  readonly topX: number;
}

/** The lean of a crown and the shift that keeps its top and centre (S308-AC3). Zero for a level crown. */
export function crownLean(kind: CrownKind): CrownLean {
  const a = (CROWN_LEAN_DEG[kind] * Math.PI) / 180;
  const c = Math.cos(a);
  const sn = Math.sin(a);
  const turned = crownCorners(kind).map(([x, y]) => [x * c + y * sn, y * c - x * sn] as const);
  const xs = turned.map((p) => p[0]);
  const ys = turned.map((p) => p[1]);
  const level = merlons(kind).length === 0 ? BAND.height : BAND.height + MERLON.height;
  const dx = -(Math.max(...xs) + Math.min(...xs)) / 2;
  const dy = level - Math.max(...ys);
  const top = turned.reduce((best, p) => (p[1] > best[1] ? p : best));
  return {
    angle: a,
    dx: round6(dx),
    dy: round6(dy),
    minX: round6(Math.min(...xs) + dx),
    maxX: round6(Math.max(...xs) + dx),
    maxY: round6(Math.max(...ys) + dy),
    topX: round6(top[0] + dx),
  };
}

const round6 = (n: number): number => Math.round(n * 1e6) / 1e6 + 0;

/** One keep's parts, in world metres. `y` values are the bottom of each part. */
export interface KeepParts {
  readonly crown: CrownKind;
  readonly shaft: { readonly bottom: number; readonly height: number };
  readonly band: { readonly bottom: number };
  /** Battlement bottoms sit on the band; empty for a flat crown. */
  readonly top: number;
  readonly door: { readonly bottom: number; readonly height: number };
}

export function keepParts(t: Pick<PlacedTower, "look" | "height">): KeepParts {
  const crown = crownKind(t.look);
  const merlonH = merlons(crown).length === 0 ? 0 : MERLON.height;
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

/** Which instanced batch each part of each tower goes in (plan decision 4). At most nine batches for any town: a scaffolded
 * tower's crown is the flat one's shape, so both share a batch. */
export interface KeepBatches {
  readonly shafts: readonly PlacedTower[];
  readonly crowns: Readonly<Record<CrownBatch, readonly PlacedTower[]>>;
  /** Towers whose wall is unread: a scaffold, and mist at the foot. */
  readonly unread: readonly PlacedTower[];
  /** Towers whose size is unknown: a cloud. */
  readonly unsized: readonly PlacedTower[];
}

export type CrownBatch = Exclude<CrownKind, "scaffold">;
export const CROWN_KINDS: readonly CrownBatch[] = ["whole", "gapped", "broken", "flat"];

export function crownBatch(look: TowerLookToken): CrownBatch {
  const kind = crownKind(look);
  return kind === "scaffold" ? "flat" : kind;
}

export function keepBatches(placed: readonly PlacedTower[]): KeepBatches {
  const crowns: Record<CrownBatch, PlacedTower[]> = { whole: [], gapped: [], broken: [], flat: [] };
  for (const t of placed) crowns[crownBatch(t.look)].push(t);
  return { shafts: [...placed], crowns, unread: placed.filter((t) => !t.wallKnown), unsized: placed.filter((t) => !t.sizeKnown) };
}

/** How many draws the towers take: shafts and bases (one each, when any keep stands), crowns in use, scaffolds with their foot mist, clouds. */
export function batchCount(b: KeepBatches): number {
  const keeps = b.shafts.length > 0 ? 2 : 0;
  return keeps + CROWN_KINDS.filter((k) => b.crowns[k].length > 0).length + (b.unread.length > 0 ? 2 : 0) + (b.unsized.length > 0 ? 1 : 0);
}

const round = (n: number): number => Math.round(n * 1000) / 1000;

/** The scaffold round an unread wall (S313-AC1): poles at the corners, two rings of rails, braces, loose planks on top. */
export const SCAFFOLD = { half: 0.84, pole: 0.09, rails: [0.36, 0.72] as const, over: [0.35, 0.15, 0.25, 0.45] as const, planks: [-0.5, -0.16, 0.42] as const } as const;

/** One puff of mist: centre and radius, metres; `y` is from the ground for foot mist, from the tower's top for the cloud. */
export interface Puff {
  readonly x: number;
  readonly y: number;
  readonly z: number;
  readonly r: number;
}
/** Low mist round the foot of an unread wall. Fixed, no seed. */
export const FOOT_MIST: readonly Puff[] = [
  { x: -0.42, y: 0.34, z: 0.42, r: 0.48 },
  { x: 0.42, y: 0.28, z: 0.44, r: 0.46 },
  { x: 0.42, y: 0.36, z: -0.42, r: 0.48 },
  { x: -0.44, y: 0.3, z: -0.42, r: 0.46 },
];
/** The cloud round the upper shaft of a tower of unknown size: it ends below the crown band (S313-AC2). */
export const CLOUD: readonly Puff[] = [
  { x: -0.62, y: -1.06, z: 0.6, r: 0.42 },
  { x: 0, y: -1.12, z: 0.78, r: 0.46 },
  { x: 0.62, y: -1.06, z: 0.6, r: 0.42 },
  { x: 0.76, y: -1.12, z: -0.05, r: 0.44 },
  { x: 0.6, y: -1.06, z: -0.64, r: 0.42 },
  { x: -0.05, y: -1.12, z: -0.78, r: 0.44 },
  { x: -0.62, y: -1.06, z: -0.58, r: 0.42 },
  { x: -0.76, y: -1.14, z: 0.02, r: 0.44 },
];
/** Puffs are flattened to this share of their radius. */
export const PUFF_FLAT = 0.7;
/** How finely a puff is cut: 42 triangles each, so 32 towers with nothing known stay under the triangle cap (S313-AC7). */
export const PUFF_SIDES = { round: 7, up: 4 } as const;
/** Mist is see-through: thinner at the foot, so the door shows through it, thicker in the cloud. */
export const MIST_ALPHA = { foot: 0.7, cloud: 0.8 } as const;
