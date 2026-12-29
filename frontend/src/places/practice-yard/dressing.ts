// The yard's dressing as data (S303 plan decisions 4 and 5): which piece of which file stands where. Pure, no three, and
// it reads no world answer: the dressing is the same for every town (S303-AC6). Fixed positions, so no seed.
// Metres; origin at the yard's centre, +x east, +z south (as plan.ts). `turn` is radians about the vertical.
import type { DressingGroup, DressingPiece } from "../../engine/assets/modelFiles";
import type { Box } from "../../engine/move/mover";
import { PEOPLE, peopleBoxes } from "./people";
import { yardPlan } from "./plan";

export type { DressingGroup, DressingPiece };

/** The wall's outer face, from the centre (S301's yard: 20 m plus the 0.5 m wall). */
export const WALL_OUTER = yardPlan.size / 2 + yardPlan.wall.thickness;

// The horizon (S303-AC3): two lines on each side, outside the wall. The near line holds hills and tree clumps, the far
// line mountains. The lists are cycled, and each piece turns a fixed step, so neighbours never look copied. Hexagon
// pieces stand on a tile with an earth rim about 0.2 of their unit high: it is sunk, so only the grass top shows.
const TILE_RIM = 0.2;
const NEAR = { offset: 30, from: -24, step: 6, count: 9, scale: 6 } as const; // ends short of the corners: no overlap
const FAR = { offset: 44, from: -40, step: 16, count: 6, scale: 11 } as const;
const NEAR_NODES = ["hills_A_trees", "trees_A_medium", "hills_B", "trees_B_large", "hills_C_trees", "hills_A", "trees_A_small", "hills_C"];
const FAR_NODES = ["mountain_A", "mountain_B_grass", "mountain_C", "mountain_A_grass_trees", "mountain_B"];

type Side = { readonly along: "x" | "z"; readonly sign: 1 | -1 };
const SIDES: readonly Side[] = [
  { along: "x", sign: -1 }, // north
  { along: "z", sign: 1 }, // east
  { along: "x", sign: 1 }, // south
  { along: "z", sign: -1 }, // west
];

function line(spec: typeof NEAR | typeof FAR, nodes: readonly string[], first: number): DressingPiece[] {
  const out: DressingPiece[] = [];
  let k = first;
  for (const side of SIDES) {
    for (let i = 0; i < spec.count; i += 1) {
      const t = spec.from + i * spec.step;
      const off = spec.offset * side.sign;
      out.push({
        group: "horizon",
        node: nodes[k % nodes.length],
        x: side.along === "x" ? t : off,
        y: -TILE_RIM * spec.scale,
        z: side.along === "x" ? off : t,
        turn: ((k * 7) % 12) * (Math.PI / 6),
        scale: spec.scale,
      });
      k += 1;
    }
  }
  return out;
}

export const HORIZON: readonly DressingPiece[] = Object.freeze([...line(NEAR, NEAR_NODES, 0), ...line(FAR, FAR_NODES, 3)].map((p) => Object.freeze(p)));

// Plants and props inside the wall (S303-AC4): low pieces in the east strip (a small camp past the tower rows), the two
// south corners and along the side walls. The west strip is the stall corner's (T5). Forest pieces are about a metre
// to the unit, Hexagon props about a fifth of one. A quarter turn keeps each solid box exact.
const Q = Math.PI / 2;
const PLANT = 1.4;
const TUFT = 1.2;
const PROP = 4.5;
const FLAG = 4;

function piece(group: DressingGroup, node: string, x: number, z: number, turn: number, scale: number, solid?: number): DressingPiece {
  return Object.freeze({ group, node, x, y: 0, z, turn, scale, ...(solid ? { solid: Object.freeze({ w: solid, d: solid }) } : {}) });
}

export const PLANTS_AND_PROPS: readonly DressingPiece[] = Object.freeze([
  // East camp, between the tower rows and the east wall.
  piece("props", "tent", 15.5, -14.5, Q, PROP, 2.6),
  piece("props", "barrel", 13.2, -11.5, 0, PROP, 1),
  piece("props", "barrel", 14.2, -11, Q, PROP, 1),
  piece("props", "crate_A_big", 17.8, -10.5, 0, PROP, 1),
  piece("props", "crate_B_small", 18.6, -11.4, Q, PROP, 0.7),
  piece("props", "sack", 17, -12.5, 0, PROP, 0.8),
  piece("props", "wheelbarrow", 16.5, -8.2, Q, PROP, 2.4),
  piece("props", "bucket_water", 13.4, -9, 0, PROP, 0.7),
  piece("props", "flag_blue", 12.5, -17.8, 0, FLAG, 1.2),
  piece("props", "flag_yellow", 18.8, -17.8, 0, FLAG, 1.2),
  // South-west corner.
  piece("plants", "bush_3_a", -17.5, 17.5, 0, PLANT, 1.5),
  piece("plants", "bush_2_a", -16, 18.3, Q, PLANT, 0.8),
  piece("plants", "bush_4_a", -18.4, 15.8, 0, PLANT, 0.9),
  piece("plants", "rock_1_a", -14.5, 18.4, Q, PLANT, 0.9),
  piece("plants", "grass_1_a", -15.3, 16.6, 0, TUFT),
  piece("plants", "grass_2_a", -18.6, 13.6, Q, TUFT),
  piece("plants", "grass_1_a", -13.2, 17.2, Q, TUFT),
  // South-east corner.
  piece("plants", "bush_3_a", 16.2, 18.2, Q, PLANT, 1.5),
  piece("plants", "bush_1_a", 17.8, 17.6, 0, 2),
  piece("plants", "rock_3_a", 18.3, 15.5, 0, PLANT, 1.4),
  piece("props", "crate_A_big", 14, 18.6, Q, PROP, 1),
  piece("props", "barrel", 15.2, 18.7, 0, PROP, 1),
  piece("plants", "grass_2_a", 13, 16.4, 0, TUFT),
  // Tufts and pebbles along the side walls, south of the tower rows.
  piece("plants", "grass_1_a", -19.2, 4, 0, TUFT),
  piece("plants", "grass_2_a", -19.3, 7.5, Q, TUFT),
  piece("plants", "rock_2_a", -18.9, 1, 0, 2),
  piece("plants", "grass_1_a", 19.2, 1, Q, TUFT),
  piece("plants", "rock_2_a", 19, 3.5, 0, 2),
]);

// The stall corner (S303-AC5): market goods in the west strip, never money. Only nodes on this list may stand there; the
// file's coins, bars, scales, keys and chest stay unused.
export const STALL_GOODS: readonly string[] = Object.freeze([
  "textiles_A",
  "textiles_B",
  "textiles_C",
  "textiles_stack_large",
  "textiles_stack_small",
  "pallet",
  "crate_A_small",
  "crate_B_big",
  "sack",
  "barrel",
  "flag_blue",
  "flag_yellow",
]);
const CLOTH = 1;
const PALLET_TOP = 0.3;

export const STALL: readonly DressingPiece[] = Object.freeze([
  piece("stall", "pallet", -15.5, -14, 0, CLOTH, 1.6),
  Object.freeze({ ...piece("stall", "textiles_stack_large", -15.5, -14, 0, CLOTH, 1.7), y: PALLET_TOP }),
  piece("stall", "textiles_stack_small", -17.5, -11, 0, CLOTH, 1.7),
  piece("stall", "textiles_A", -13.5, -11.8, 0, CLOTH, 1),
  piece("stall", "textiles_C", -13.6, -14.6, Q, CLOTH, 1.6),
  piece("stall", "textiles_B", -18, -15.5, 0, CLOTH, 1),
  piece("stall", "crate_B_big", -17.8, -8.8, 0, PROP, 1),
  piece("stall", "crate_A_small", -16.8, -8.4, Q, PROP, 0.7),
  piece("stall", "barrel", -13.2, -9, 0, PROP, 1),
  piece("stall", "sack", -14.5, -8.4, Q, PROP, 0.8),
  piece("stall", "flag_blue", -12.6, -17.8, 0, FLAG, 1.2),
  piece("stall", "flag_yellow", -18.8, -17.8, 0, FLAG, 1.2),
]);

// Grass tufts and pebbles over the open ground (S309-AC2). Clumps on a fixed grid, each cell kept or skipped by a fixed
// hash, so every load and every town draws the same ground. No clump on the path, near the spawn, the cart, the tower
// rows, S301's two piles, a solid piece or the wall. Every piece is small and walk-through: none is solid.
export const SCATTER = { cell: 2.5, keep: 0.5, jitter: 0.7, clump: 0.4, reach: 18.6 } as const;
/** The 32-tower rows plus 1.4 m (S302's layout: rows of 8 on 2.8 m from z = -17, fog footprint 1.8 m). The test in
 * world/ checks this against the layout itself. */
export const TOWER_ROWS_CLEAR = { minX: -12.1, maxX: 12.1, minZ: -19.3, maxZ: -6.3 } as const;
export const PATH_CLEAR = { halfWidth: 1.6, north: -8.4, south: yardPlan.spawn.z + 3 } as const;
export const SPAWN_CLEAR = 3.5;
export const PIECE_CLEAR = 0.8;
/** The marketplace's ground, hall and all twelve stall places (S109): bare in every town, so the grass never changes. */
const S = yardPlan.marketStalls;
export const MARKET_CLEAR = [
  rectOf(yardPlan.market),
  { minX: S.first + S.step * (S.perRow - 1) - S.w / 2, maxX: S.first + S.w / 2, minZ: Math.min(...S.rows) - S.d / 2, maxZ: Math.max(...S.rows) + S.d / 2 },
];
/** The library's ground and the 2 m before its shelf (S110): bare in every town too, so no tuft hides a book. */
export const LIBRARY_CLEAR = { ...rectOf(yardPlan.library), maxZ: yardPlan.library.z + yardPlan.library.d / 2 + 2 };
const TUFT_NODES = ["grass_1_a", "grass_1_a", "grass_2_a", "grass_1_a", "grass_2_a", "rock_2_a"] as const;
const TUFT_SCALE: Record<(typeof TUFT_NODES)[number], number> = { grass_1_a: 1.6, grass_2_a: 1.2, rock_2_a: 1.4 };

/** The storm bell's ground (S111): bare, so no tuft stands in it. */
const BELL_CLEAR = rectOf(yardPlan.bell);

/** Where the four people stand (S314-AC10): bare, whether or not their file draws. */
const PEOPLE_CLEAR = peopleBoxes(PEOPLE, true);

/** A whole-number hash to [0, 1): same input, same output, on every machine. */
function cellHash(ix: number, iz: number, salt: number): number {
  let h = (Math.imul(ix | 0, 2246822519) ^ Math.imul(iz | 0, 3266489917) ^ Math.imul(salt | 0, 668265263)) | 0;
  h = Math.imul(h ^ (h >>> 15), 2654435761);
  h ^= h >>> 13;
  return (h >>> 0) / 4294967296;
}

type Rect = { minX: number; maxX: number; minZ: number; maxZ: number };
function rectOf(c: { x: number; z: number; w: number; d: number }): Rect {
  return { minX: c.x - c.w / 2, maxX: c.x + c.w / 2, minZ: c.z - c.d / 2, maxZ: c.z + c.d / 2 };
}
const gap = (x: number, z: number, r: Rect) => Math.hypot(Math.max(r.minX - x, 0, x - r.maxX), Math.max(r.minZ - z, 0, z - r.maxZ));

/** True where a scatter piece may stand. Exported for the tests. */
export function scatterClear(x: number, z: number): boolean {
  if (Math.max(Math.abs(x), Math.abs(z)) > SCATTER.reach) return false;
  if (Math.hypot(x - yardPlan.spawn.x, z - yardPlan.spawn.z) < SPAWN_CLEAR) return false;
  if (Math.abs(x - yardPlan.spawn.x) < PATH_CLEAR.halfWidth && z > PATH_CLEAR.north && z < PATH_CLEAR.south) return false;
  if (gap(x, z, TOWER_ROWS_CLEAR) === 0) return false;
  for (const r of [...MARKET_CLEAR, LIBRARY_CLEAR, BELL_CLEAR, ...PEOPLE_CLEAR]) if (gap(x, z, r) < 0.4) return false;
  for (const c of [...yardPlan.colliders, yardPlan.cart]) if (gap(x, z, rectOf(c)) < PIECE_CLEAR) return false;
  for (const p of [...PLANTS_AND_PROPS, ...STALL]) {
    const half = p.solid ? Math.max(p.solid.w, p.solid.d) / 2 : 0.3;
    if (Math.hypot(x - p.x, z - p.z) < half + PIECE_CLEAR) return false;
  }
  return true;
}

function scatter(): DressingPiece[] {
  const out: DressingPiece[] = [];
  const n = Math.ceil((2 * SCATTER.reach) / SCATTER.cell);
  for (let ix = -n; ix <= n; ix += 1) {
    for (let iz = -n; iz <= n; iz += 1) {
      if (cellHash(ix, iz, 1) > SCATTER.keep) continue;
      const cx = ix * SCATTER.cell + (cellHash(ix, iz, 2) - 0.5) * 2 * SCATTER.jitter;
      const cz = iz * SCATTER.cell + (cellHash(ix, iz, 3) - 0.5) * 2 * SCATTER.jitter;
      const count = 1 + Math.floor(cellHash(ix, iz, 4) * 3);
      for (let k = 0; k < count; k += 1) {
        const a = cellHash(ix, iz, 10 + k) * Math.PI * 2;
        const x = round2(cx + (k === 0 ? 0 : Math.cos(a) * SCATTER.clump));
        const z = round2(cz + (k === 0 ? 0 : Math.sin(a) * SCATTER.clump));
        if (!scatterClear(x, z)) continue;
        const node = TUFT_NODES[Math.floor(cellHash(ix, iz, 20 + k) * TUFT_NODES.length)];
        out.push(Object.freeze({ group: "plants", node, x, y: 0, z, turn: round2(a), scale: TUFT_SCALE[node] }));
      }
    }
  }
  return out;
}
const round2 = (n: number): number => Math.round(n * 100) / 100;

export const GROUND_SCATTER: readonly DressingPiece[] = Object.freeze(scatter());

// S301's two boxes drawn as cargo piles (S309-AC6): crates, barrels and sacks from the props file, every piece inside
// its box's footprint, so the box stays the collider and nothing pokes out of it. Offsets from the box's centre.
const CRATE = 0.95; // crate_A_big at PROP scale
type Slot = readonly [node: string, dx: number, dy: number, dz: number, turn: number];
function pile(c: { x: number; z: number }, slots: readonly Slot[]): DressingPiece[] {
  return slots.map(([node, dx, dy, dz, turn]) => Object.freeze({ group: "props" as const, node, x: c.x + dx, y: dy, z: c.z + dz, turn, scale: PROP }));
}
const [NORTH_BOX, EAST_BOX] = yardPlan.colliders;
export const CARGO: readonly DressingPiece[] = Object.freeze([
  // North box, 4 m by 2.5 m: a row of crates at the back, barrels and a sack in front. One high, so it hides as little
  // as it can of the two west towers behind it (S112-AC5).
  ...pile(NORTH_BOX, [
    ["crate_A_big", -1.45, 0, -0.75, 0], ["crate_A_big", -0.48, 0, -0.75, Q], ["crate_A_big", 0.49, 0, -0.75, 0], ["crate_A_big", 1.46, 0, -0.75, 0],
    ["crate_A_big", -1.45, 0, 0.22, Q], ["barrel", -0.45, 0, 0.2, 0], ["barrel", 0.55, 0, 0.15, 0], ["crate_B_small", 1.5, 0, 0.2, Q],
    ["sack", 1.5, 0.63, 0.2, 0.3], ["barrel", -1.0, 0, 0.78, 0], ["sack", 0.2, 0, 0.8, Q], ["crate_B_small", 1.2, 0, 0.82, 0],
  ]),
  // East box, 3 m by 5 m: a long stack two high on its east side, a barrel row and sacks on the west.
  ...pile(EAST_BOX, [
    ["crate_A_big", 0.95, 0, -1.95, 0], ["crate_A_big", 0.95, 0, -0.98, Q], ["crate_A_big", 0.95, 0, 0, 0], ["crate_A_big", 0.95, 0, 0.98, 0], ["crate_A_big", 0.95, 0, 1.95, Q],
    ["crate_A_big", 0.95, CRATE, -1.45, 0], ["crate_A_big", 0.95, CRATE, 0.5, Q], ["crate_B_small", 0.95, CRATE, 1.6, 0],
    ["barrel", -0.05, 0, -1.9, 0], ["barrel", -0.05, 0, -0.9, 0], ["crate_A_big", -0.05, 0, 0.6, Q], ["sack", -0.05, CRATE, 0.6, 0.2],
    ["barrel", -0.95, 0, -1.4, 0], ["sack", -0.95, 0, 0.1, Q], ["crate_B_small", -0.95, 0, 1.6, 0], ["sack", -0.1, 0, 1.9, 0.5],
  ]),
]);

/** Every dressing piece. */
export const DRESSING: readonly DressingPiece[] = Object.freeze([...HORIZON, ...PLANTS_AND_PROPS, ...STALL, ...GROUND_SCATTER]);

/** The solid pieces as mover boxes, joined to the yard's own (plan decision 9). */
export function dressingBoxes(pieces: readonly DressingPiece[] = DRESSING): Box[] {
  return pieces.flatMap((p) =>
    p.solid ? [{ minX: p.x - p.solid.w / 2, maxX: p.x + p.solid.w / 2, minZ: p.z - p.solid.d / 2, maxZ: p.z + p.solid.d / 2 }] : [],
  );
}
