// Which tower the figure stands next to (S302-AC4, plan decision 8). Pure, no three.
// Distance is from the figure's spot to the tower's square edge, not its centre.
import type { PlacedTower } from "./towerLayout";

export const REACH = 2;

/** Distance from a point to a square of side `side` centred on (cx, cz); 0 inside it. */
export function edgeDistance(x: number, z: number, cx: number, cz: number, side: number): number {
  const h = side / 2;
  const dx = Math.max(Math.abs(x - cx) - h, 0);
  const dz = Math.max(Math.abs(z - cz) - h, 0);
  return Math.hypot(dx, dz);
}

/** The closest tower within `reach` metres of its edge, or null. Ties go to the first in the answer's order. */
export function nearestTower(
  pos: { readonly x: number; readonly z: number },
  placed: readonly PlacedTower[],
  reach: number = REACH,
): PlacedTower | null {
  if (!Number.isFinite(pos.x) || !Number.isFinite(pos.z)) return null;
  let best: PlacedTower | null = null;
  let bestD = Infinity;
  for (const t of placed) {
    const d = edgeDistance(pos.x, pos.z, t.x, t.z, t.side);
    if (d <= reach && d < bestD) {
      best = t;
      bestD = d;
    }
  }
  return best;
}

/** The reason line to show: the fog tower's name and reason when the figure stands next to it, else null (S302-AC4). */
export function fogReasonNear(
  pos: { readonly x: number; readonly z: number } | null,
  placed: readonly PlacedTower[],
): string | null {
  if (!pos) return null;
  const t = nearestTower(pos, placed);
  return t && t.fog && t.reason ? `${t.name}: ${t.reason}` : null;
}

/** What the figure stands next to, by the same reach: the nearest tower's fog flag, or none (S201 plan decision 4). */
export function nearKind(
  pos: { readonly x: number; readonly z: number } | null,
  placed: readonly PlacedTower[],
): "none" | "clear" | "fog" {
  if (!pos) return "none";
  const t = nearestTower(pos, placed);
  return t === null ? "none" : t.fog ? "fog" : "clear";
}
