// What the figure stands next to, looked at every frame, said only when it changes (S201-AC18, plan decision 6).
// Pure, no three: NearWatch.tsx calls it from the frame loop, right after the walker moves the figure.
import { nearKind } from "./nearestTower";
import type { PlacedTower } from "./towerLayout";

export type NearKind = ReturnType<typeof nearKind>;

/** A tracker: the kind on the first look and after each change, else null. A new layout is looked at afresh. */
export function nearTracker(): (pos: { readonly x: number; readonly z: number }, placed: readonly PlacedTower[]) => NearKind | null {
  let last: NearKind | null = null;
  let town: readonly PlacedTower[] | null = null;
  return (pos, placed) => {
    const now = nearKind(pos, placed);
    if (placed === town && now === last) return null;
    town = placed;
    last = now;
    return now;
  };
}
