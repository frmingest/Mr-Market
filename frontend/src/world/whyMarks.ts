// The marks on a tower: whether a why is pinned (S104-AC6, plan decisions 9 and 10), and the cracked seal on its south
// face while a look back is due (S108-AC2, plan decision 13). Pure, no three.
// Metres. A bare pole: none yet. A pole with a flag: one is pinned. Shape says it, never colour alone. Every pole rises
// the same 0.9 m over its own tower's size height, so poles keep the towers' order and say nothing about size.
import type { PlacedTower } from "./towerLayout";
import { BAND, MERLON, PLINTH, SCAFFOLD } from "./towerShape";
import { dueSeal, type WhysLoad } from "./whysLogic";

export const POLE = {
  /** How far every pole rises over its tower's top. */
  rise: 0.9,
  side: 0.07,
  /** The foot goes down past the battlements into the band, so no pole floats. The same on every tower. */
  foot: MERLON.height + BAND.height / 2,
} as const;
/** The cloth: it hangs from the pole's top, toward the east, broad side to the south, where the hero comes from. */
export const CLOTH = { width: 0.6, height: 0.36, depth: 0.03 } as const;

/**
 * The seal: wax on a paper tag. The wax is a round disc in two pieces, one slipped down past the other, and the paper
 * shows through the jagged gap, whatever the wall behind. The tag hangs over the door and under the top of the smallest
 * keep, and proud of the crown band, so nothing on any tower hides it.
 */
export const SEAL = { height: 1.2, radius: 0.26, depth: 0.14, gap: 0.07, slip: 0.03, arc: 6, wax: 0.05, paper: { width: 0.72, height: 0.56 } } as const;

export interface WhyMark {
  readonly id: string;
  readonly x: number;
  /** The tower's top: the pole rises from here. */
  readonly y: number;
  readonly z: number;
  readonly kind: "bare" | "flag";
  /** A look back is due: a cracked seal hangs on the south face. `front` is the z of what stands out most there: the
   * plinth, or the scaffold of an unread wall. */
  readonly seal: boolean;
  readonly front: number;
}

/** One mark per drawn tower, fog towers included. None at all until the whys are read: unread is not "no why". */
export function whyMarks(placed: readonly PlacedTower[], whys: WhysLoad): readonly WhyMark[] {
  if (whys.kind !== "ready") return NONE;
  return placed.map((t) => {
    const why = whys.whys.get(t.id);
    return { id: t.id, x: t.x, y: t.height, z: t.z, kind: why ? "flag" : "bare", seal: why !== undefined && dueSeal(why) !== null, front: t.z + (t.wallKnown ? PLINTH.side / 2 : SCAFFOLD.half + SCAFFOLD.pole / 2) };
  });
}
const NONE: readonly WhyMark[] = Object.freeze([]);

/** Poles, flags and seals drawn, for the test hook; null while there are no marks. Counts, never a word. */
export function markCounts(marks: readonly WhyMark[]): { poles: number; flags: number; seals: number } | null {
  return marks.length === 0 ? null : { poles: marks.length, flags: marks.filter((m) => m.kind === "flag").length, seals: marks.filter((m) => m.seal).length };
}
