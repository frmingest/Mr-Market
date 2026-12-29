// The great courtyard as data (S319-AC2, AC4, AC6, AC9; plan decisions 3, 4 and 7). Pure, no three. Metres, origin at
// the centre, +x east, +z south. Angles round the ring start at the south gate: (r sin a, r cos a).
// Sizes and rings are Aladdin's at 7ced1af (layout.ts, outdoorPlan.ts, keepModelsLogic.ts, townPlan.ts, marketPieces.ts).
import type { Tall } from "../../engine/camera/cameraClear";
import type { Disc, Edge, Solid, TurnedBox } from "../../engine/move/solids";
import { boxOf, type FootSpot, type Spot, type TownSpots } from "../../engine/place/townSpots";

const DEG = Math.PI / 180;
const round = (n: number): number => Math.round(n * 1000) / 1000;
const on = (radius: number, angle: number): Spot => ({ x: round(radius * Math.sin(angle)), z: round(radius * Math.cos(angle)) });

/** keep.glb at scale 1, to the centimetre (Aladdin keepModelsLogic.ts; heights without the cut flags), and the scales. */
const KEEP_MODEL = { width: 1.98, depth: 2.26, height: 3.8 } as const;
const CORNER_MODEL = { width: 1.2, depth: 1.38, height: 2.29 } as const;
const CASTLE_SCALE = 5.6;
const CORNER_SCALE = 4.8;
/** The castle's south face. */
const CASTLE_FACE_Z = -19;

const castleW = round(KEEP_MODEL.width * CASTLE_SCALE);
const castleD = round(KEEP_MODEL.depth * CASTLE_SCALE);

export const courtyardPlan = {
  /** `gateHalfAngle`: pieces nearer south than this are left out, which opens about 31 m. */
  wall: { radius: 54, height: 6, thickness: 1.6, segments: 32, gateHalfAngle: 0.2 },
  cobbleRadius: 46.5,
  /** The end of the ground he can walk on. */
  edge: 104,
  castle: { x: 0, z: round(CASTLE_FACE_Z - castleD / 2), w: castleW, d: castleD, h: round(KEEP_MODEL.height * CASTLE_SCALE), scale: CASTLE_SCALE },
  corner: {
    r: round((Math.max(CORNER_MODEL.width, CORNER_MODEL.depth) / 2) * CORNER_SCALE),
    h: round(CORNER_MODEL.height * CORNER_SCALE),
    scale: CORNER_SCALE,
  },
  /** The road south, from the cobbles' edge through the gate. Drawn only. */
  road: { halfWidth: 3, from: 46.5, to: 92 },
} as const;

/** The straight pieces of the wall, each turned to its place on the ring; the southern three are left out. */
export function wallPieces(): readonly TurnedBox[] {
  const { radius, thickness, segments, gateHalfAngle } = courtyardPlan.wall;
  const w = round(2 * radius * Math.sin(Math.PI / segments) + 0.4); // a small overlap, so no crack shows
  return Array.from({ length: segments }, (_, i) => (2 * Math.PI * i) / segments)
    .filter((a) => Math.min(a, 2 * Math.PI - a) >= gateHalfAngle)
    .map((angle) => Object.freeze({ kind: "turned" as const, ...on(radius, angle), w, d: thickness, angle }));
}

/** The four corner towers. `turn` faces each to the middle. */
export function cornerTowers(): readonly (Disc & { readonly turn: number })[] {
  return [45, 135, 225, 315].map((deg) => {
    const at = on(courtyardPlan.wall.radius, deg * DEG);
    return Object.freeze({ kind: "disc" as const, ...at, r: courtyardPlan.corner.r, turn: Math.atan2(-at.x, -at.z) });
  });
}

/** Aladdin's three rings, outermost first: the first and last angle from the gate, and places a side. */
const RINGS = [
  { radius: 42, from: 92, to: 158, perSide: 4 },
  { radius: 29, from: 100, to: 150, perSide: 3 },
  { radius: 17.5, from: 88, to: 130, perSide: 2 },
] as const;
/** The middle ring's far midpoints stand out here: at 29 m their doubled rings would touch their neighbours' (AC4). */
const MOVED_OUT = 34.5;
const EXTRA = { radius: 42, angle: 81 } as const;

/** East, then west. */
const pair = (radius: number, deg: number): Spot[] => [on(radius, deg * DEG), on(radius, -deg * DEG)];
const stepOf = (r: (typeof RINGS)[number]): number => (r.to - r.from) / (r.perSide - 1);

/** The 32 places, best first (S319-AC4). Only the answer's order decides who takes which. */
function towerPlaces(): readonly Spot[] {
  const aladdin = RINGS.flatMap((r) => Array.from({ length: r.perSide }, (_, i) => pair(r.radius, r.from + i * stepOf(r))).flat());
  const between = RINGS.flatMap((r) =>
    Array.from({ length: r.perSide - 1 }, (_, i) => pair(r.radius === 29 && i === 1 ? MOVED_OUT : r.radius, r.from + (i + 0.5) * stepOf(r))).flat(),
  );
  return Object.freeze([...aladdin, ...between, ...pair(EXTRA.radius, EXTRA.angle)]);
}

/** The side of the square a tower's returns ring takes, twice the yard's (S112, S319-AC4). */
export const RING_SIDE = 5.44;

/** Aladdin's market corner and, beside the road, the front of its Hall of Records (12.5, 92). */
const HALL: FootSpot = { x: 30, z: 21, w: 4.4, d: 3.2 };

/** Where the courtyard's things stand. Cart, bell and people stand as in the yard, 26 m further south. */
export const courtyardSpots: TownSpots = Object.freeze({
  arrival: { x: 0, z: 36, heading: Math.PI },
  cart: { x: 2, z: 33, w: 2.4, d: 1.6 },
  bell: { x: 4.4, z: 29, w: 1.2, d: 0.8 },
  market: HALL,
  // The hall and its stalls move as one group, set out as in the yard.
  stalls: { first: 26, step: -1.35, rows: [24.3, 19.8], perRow: 6, w: 1.1, d: 0.9 },
  library: { x: 6.6, z: 92, w: 4.8, d: 1.8, quarter: 3 },
  people: [
    { id: "guard", x: -1.9, z: 21.4, turn: 0.25 },
    { id: "scout", x: 1.9, z: 21.4, turn: -0.25 },
    { id: "oracle", x: -3, z: 31.3, turn: 0.75 },
    { id: "partner", x: -4.9, z: 31.9, turn: 0.95 },
  ],
  towers: { places: towerPlaces(), scale: 2 },
} satisfies TownSpots);

const EDGE: Edge = Object.freeze({ kind: "edge", r: courtyardPlan.edge });

/** What always stands: the wall, its towers, the castle and the end of the ground. Towers and helpers add their own. */
export const courtyardSolids: readonly Solid[] = Object.freeze([...wallPieces(), ...cornerTowers(), Object.freeze(boxOf(courtyardPlan.castle)), EDGE]);

/** The stones on the wall's top stand this high above it. */
const MERLON_H = 0.7;

/** The marketplace roof's ridge, a little above the hero. */
const HALL_H = 2.9;

/** What the camera never goes into (S310-AC13): the wall with its stones, corner towers, castle and marketplace hall. */
export const courtyardTall: readonly Tall[] = Object.freeze([
  ...wallPieces().map((p) => ({ ...p, h: courtyardPlan.wall.height + MERLON_H })),
  ...cornerTowers().map((t) => ({ ...t, h: courtyardPlan.corner.h })),
  { ...boxOf(courtyardPlan.castle), h: courtyardPlan.castle.h },
  { ...boxOf(HALL), h: HALL_H },
]);
