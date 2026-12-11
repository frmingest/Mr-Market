// The yard's dressing as data (S303 plan decisions 4 and 5): which piece of which file stands where. Pure, no three, and
// it reads no world answer: the dressing is the same for every town (S303-AC6). Fixed positions, so no seed.
// Metres; origin at the yard's centre, +x east, +z south (as plan.ts). `turn` is radians about the vertical.
import type { ModelGroup } from "../../engine/assets/modelFiles";
import type { Box } from "../../engine/move/mover";
import { yardPlan } from "./plan";

export type DressingGroup = Exclude<ModelGroup, "hero">;

export interface DressingPiece {
  readonly group: DressingGroup;
  /** The top-level node in the group's file. */
  readonly node: string;
  readonly x: number;
  /** Height of the node's origin; below 0 sinks a hex tile's earth rim into the ground. */
  readonly y: number;
  readonly z: number;
  readonly turn: number;
  /** Multiplies the node's own size: KayKit packs come in different units. */
  readonly scale: number;
  /** A box the figure cannot walk through, centred on the piece (plan decision 9). */
  readonly solid?: { readonly w: number; readonly d: number };
}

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

/** Every dressing piece. */
export const DRESSING: readonly DressingPiece[] = Object.freeze([...HORIZON, ...PLANTS_AND_PROPS, ...STALL]);

/** The solid pieces as mover boxes, joined to the yard's own (plan decision 9). */
export function dressingBoxes(pieces: readonly DressingPiece[] = DRESSING): Box[] {
  return pieces.flatMap((p) =>
    p.solid ? [{ minX: p.x - p.solid.w / 2, maxX: p.x + p.solid.w / 2, minZ: p.z - p.solid.d / 2, maxZ: p.z + p.solid.d / 2 }] : [],
  );
}
