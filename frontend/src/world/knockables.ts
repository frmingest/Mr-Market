// What the plate can name: the towers and the yard's buildings, one plate and one key for all (S109 plan decision 12).
// Pure, no three. The nearest by S302's reach; distance is to the footprint's edge, and a tie goes to the first listed.
import { libraryWords } from "../data/words/library";
import { marketWords } from "../data/words/market";
import { yardPlan } from "../places/practice-yard/plan";
import { REACH } from "./nearestTower";
import type { PlacedTower } from "./towerLayout";

export interface Knockable {
  readonly kind: "tower" | "market" | "library";
  readonly id: string;
  readonly name: string;
  readonly x: number;
  readonly z: number;
  readonly w: number;
  readonly d: number;
}

export const MARKET: Knockable = Object.freeze({ kind: "market", id: "market", name: marketWords.name, ...yardPlan.market });
export const LIBRARY: Knockable = Object.freeze({ kind: "library", id: "library", name: libraryWords.name, ...yardPlan.library });

/** Every tower, then the marketplace and the library when they stand. Made once per town, so the nearest one keeps its identity. */
export function knockables(placed: readonly PlacedTower[], market: boolean, library = false): readonly Knockable[] {
  const towers = placed.map((t): Knockable => ({ kind: "tower", id: t.id, name: t.name, x: t.x, z: t.z, w: t.side, d: t.side }));
  return [...towers, ...(market ? [MARKET] : []), ...(library ? [LIBRARY] : [])];
}

export function nearestKnockable(pos: { readonly x: number; readonly z: number }, all: readonly Knockable[]): Knockable | null {
  if (!Number.isFinite(pos.x) || !Number.isFinite(pos.z)) return null;
  let best: Knockable | null = null;
  let bestD = Infinity;
  for (const k of all) {
    const d = Math.hypot(Math.max(Math.abs(pos.x - k.x) - k.w / 2, 0), Math.max(Math.abs(pos.z - k.z) - k.d / 2, 0));
    if (d <= REACH && d < bestD) {
      best = k;
      bestD = d;
    }
  }
  return best;
}
