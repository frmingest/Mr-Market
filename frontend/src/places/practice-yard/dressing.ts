// The yard's dressing as data (S303 plan decisions 4 and 5): which piece of which file stands where. Pure, no three, and
// it reads no world answer: the dressing is the same for every town (S303-AC6). Fixed positions, so no seed.
// Metres; origin at the yard's centre, +x east, +z south (as plan.ts). `turn` is radians about the vertical.
import type { ModelGroup } from "../../engine/assets/modelFiles";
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

export const HORIZON: readonly DressingPiece[] = Object.freeze([...line(NEAR, NEAR_NODES, 0), ...line(FAR, FAR_NODES, 3)]);

/** Every dressing piece. T4 and T5 add the plants, props and stall. */
export const DRESSING: readonly DressingPiece[] = HORIZON;
