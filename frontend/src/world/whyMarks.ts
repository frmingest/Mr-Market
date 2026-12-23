// The mark on each tower's top that says whether a why is pinned (S104-AC6, plan decisions 9 and 10). Pure, no three.
// Metres. A bare pole: none yet. A pole with a flag: one is pinned. Shape says it, never colour alone. Every pole rises
// the same 0.9 m over its own tower's size height, so poles keep the towers' order and say nothing about size.
import type { PlacedTower } from "./towerLayout";
import { BAND, MERLON } from "./towerShape";
import type { WhysLoad } from "./whysLogic";

export const POLE = {
  /** How far every pole rises over its tower's top. */
  rise: 0.9,
  side: 0.07,
  /** The foot goes down past the battlements into the band, so no pole floats. The same on every tower. */
  foot: MERLON.height + BAND.height / 2,
} as const;
/** The cloth: it hangs from the pole's top, toward the east, broad side to the south, where the hero comes from. */
export const CLOTH = { width: 0.6, height: 0.36, depth: 0.03 } as const;

export interface WhyMark {
  readonly id: string;
  readonly x: number;
  /** The tower's top: the pole rises from here. */
  readonly y: number;
  readonly z: number;
  readonly kind: "bare" | "flag";
}

/** One mark per drawn tower, fog towers included. None at all until the whys are read: unread is not "no why". */
export function whyMarks(placed: readonly PlacedTower[], whys: WhysLoad): readonly WhyMark[] {
  if (whys.kind !== "ready") return NONE;
  return placed.map((t) => ({ id: t.id, x: t.x, y: t.height, z: t.z, kind: whys.whys.has(t.id) ? "flag" : "bare" }));
}
const NONE: readonly WhyMark[] = Object.freeze([]);

/** Poles drawn and flags among them, for the test hook; null while there are no marks. Counts, never a word. */
export function markCounts(marks: readonly WhyMark[]): { poles: number; flags: number } | null {
  return marks.length === 0 ? null : { poles: marks.length, flags: marks.filter((m) => m.kind === "flag").length };
}
