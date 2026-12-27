// What stands far off and grows outside the wall (S319-AC3): hills, mountains and low plants. Pure, no three, a fixed
// seed: every load and every town draws the same, and none of it carries a fact (S319-AC8). Metres, as plan.ts.
// Rings and sizes are Aladdin's at 7ced1af (horizonPieces.ts); the trees and rocks themselves come with the country.
import type { DressingPiece } from "../../engine/assets/modelFiles";

/** Small fixed random numbers (mulberry32, as Aladdin's). */
function seeded(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const round = (n: number): number => Math.round(n * 100) / 100;
/** The earth rim under a Hexagon tile, in its own units: sunk, so only the grass top shows (as in the yard). */
const TILE_RIM = 0.2;

export const HILL_BAND = { count: 16, radius: [125, 135], scale: [11, 15], phase: 0.1, nodes: ["hills_A", "hills_A_trees", "hills_B", "hills_C", "hills_C_trees"] } as const;
export const MOUNTAIN_BAND = { count: 14, radius: [140, 150], scale: [21, 27], phase: 0.3, nodes: ["mountain_B", "mountain_A_grass_trees", "mountain_C", "mountain_B_grass", "mountain_A"] } as const;

/** Evenly round the whole horizon with a little jitter. */
function band(b: typeof HILL_BAND | typeof MOUNTAIN_BAND, rand: () => number): DressingPiece[] {
  return Array.from({ length: b.count }, (_, i) => {
    const angle = b.phase + (i / b.count) * Math.PI * 2 + (rand() - 0.5) * 0.12;
    const r = b.radius[0] + rand() * (b.radius[1] - b.radius[0]);
    const turn = round(rand() * Math.PI * 2);
    const scale = round(b.scale[0] + rand() * (b.scale[1] - b.scale[0]));
    return Object.freeze({ group: "horizon" as const, node: b.nodes[i % b.nodes.length]!, x: round(r * Math.sin(angle)), y: round(-TILE_RIM * scale), z: round(r * Math.cos(angle)), turn, scale });
  });
}

function hillsAndMountains(): DressingPiece[] {
  const rand = seeded(7);
  return [...band(HILL_BAND, rand), ...band(MOUNTAIN_BAND, rand)];
}

export const HILLS_AND_MOUNTAINS: readonly DressingPiece[] = Object.freeze(hillsAndMountains());

/** Grass tufts and bushes between these radii. All are walked through. */
export const PLANT_RING = { inner: 60, outer: 100 } as const;
const PLANTS = [
  { node: "grass_1_a", count: 40, scale: [1.3, 2] },
  { node: "grass_2_a", count: 40, scale: [0.8, 1.2] },
  { node: "bush_2_a", count: 14, scale: [1.2, 1.9] },
  { node: "bush_3_a", count: 14, scale: [1, 1.6] },
  { node: "bush_4_a", count: 12, scale: [1.2, 1.8] },
] as const;

/** True where a plant may grow: off the road and the village ground beside it, and off the storm field's lawn in the
 * south-west (Aladdin's plot, #565). The country thins them again for its river and fields. */
export function plantClear(x: number, z: number): boolean {
  if (z > 0 && Math.abs(x) < (z > 56 ? 20 : 8)) return false;
  if (Math.hypot(x - 28, z - 72) < 8) return false;
  return Math.hypot(x + 56.7, z - 54.7) > 31;
}

function plants(): DressingPiece[] {
  const rand = seeded(11);
  const out: DressingPiece[] = [];
  for (const kind of PLANTS) {
    for (let placed = 0; placed < kind.count; ) {
      const angle = rand() * Math.PI * 2;
      const r = PLANT_RING.inner + rand() * (PLANT_RING.outer - PLANT_RING.inner);
      const x = round(r * Math.sin(angle));
      const z = round(r * Math.cos(angle));
      const turn = round(rand() * Math.PI * 2);
      const scale = round(kind.scale[0] + rand() * (kind.scale[1] - kind.scale[0]));
      if (!plantClear(x, z)) continue;
      out.push(Object.freeze({ group: "plants", node: kind.node, x, y: 0, z, turn, scale }));
      placed += 1;
    }
  }
  return out;
}

export const COURTYARD_PLANTS: readonly DressingPiece[] = Object.freeze(plants());
