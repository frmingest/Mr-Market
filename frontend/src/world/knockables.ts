// What the plate can name: the towers, the yard's buildings, its advisors and the storm bell, one plate and one key for all (S109 plan
// decision 12, S314 plan decision 5).
// Pure, no three. The nearest by S302's reach; distance is to the footprint's edge, and a tie goes to the first listed.
import { libraryWords } from "../data/words/library";
import { marketWords } from "../data/words/market";
import { peopleWords } from "../data/words/people";
import { stormWords } from "../data/words/storm";
import type { PlateKind } from "../hud/knockPlateLogic";
import { ADVISORS, PEOPLE, PERSON_SIDE } from "../places/practice-yard/people";
import { yardPlan } from "../places/practice-yard/plan";
import { REACH } from "./nearestTower";
import type { PlacedTower } from "./towerLayout";

export interface Knockable {
  readonly kind: PlateKind;
  readonly id: string;
  readonly name: string;
  readonly x: number;
  readonly z: number;
  readonly w: number;
  readonly d: number;
}

export const MARKET: Knockable = Object.freeze({ kind: "market", id: "market", name: marketWords.name, ...yardPlan.market });
export const LIBRARY: Knockable = Object.freeze({ kind: "library", id: "library", name: libraryWords.name, ...yardPlan.library });

export const BELL: Knockable = Object.freeze({ kind: "bell", id: "bell", name: stormWords.name, ...yardPlan.bell });

const ADVISOR_SPOTS: readonly Knockable[] = Object.freeze(
  PEOPLE.flatMap((p) => {
    const id = ADVISORS.find((a) => a === p.id);
    return id ? [Object.freeze({ kind: "person" as const, id, name: peopleWords.names[id], x: p.x, z: p.z, w: PERSON_SIDE, d: PERSON_SIDE })] : [];
  }),
);

/** The advisors he can stand by: only while the figures are drawn (S314-AC5). */
export const advisorSpots = (drawn: boolean): readonly Knockable[] => (drawn ? ADVISOR_SPOTS : []);

/** What stands in the yard besides the towers. One more thing is one more line here. */
export function standingThings(stands: { readonly market: boolean; readonly library: boolean; readonly people: boolean; readonly bell?: boolean }): readonly Knockable[] {
  return [...(stands.market ? [MARKET] : []), ...(stands.library ? [LIBRARY] : []), ...advisorSpots(stands.people), ...(stands.bell ? [BELL] : [])];
}

/** Every tower, then the other things that stand. Made once per town, so the nearest one keeps its identity. */
export function knockables(placed: readonly PlacedTower[], others: readonly Knockable[] = []): readonly Knockable[] {
  const towers = placed.map((t): Knockable => ({ kind: "tower", id: t.id, name: t.name, x: t.x, z: t.z, w: t.side, d: t.side }));
  return [...towers, ...others];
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
