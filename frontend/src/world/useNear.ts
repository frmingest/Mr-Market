// What the figure stands next to, ten times a second (S107 plan decision 6; S109 plan decision 12; S314 plan decision 5).
import { useCallback, useEffect, useState } from "react";
import type { AdvisorId } from "../places/practice-yard/people";
import { knockables, nearestKnockable, type Knockable } from "./knockables";
import type { PlacedTower } from "./towerLayout";

/** `others` is what stands besides the towers; keep it the same list while nothing changes. */
export function useNear(where: () => { x: number; z: number }, placed: readonly PlacedTower[], others: readonly Knockable[]): Knockable | null {
  const [near, setNear] = useState<Knockable | null>(null);
  useEffect(() => {
    const all = knockables(placed, others);
    const look = () => setNear(nearestKnockable(where(), all));
    look();
    const id = window.setInterval(look, 100);
    return () => window.clearInterval(id);
  }, [where, placed, others]);
  return near;
}

export type Building = "market" | "library";
/** What opens a panel by being looked into, talked with or rung: a building, an advisor or the storm bell. */
export type Inside = Building | AdvisorId | "bell";

/** The panel a thing opens, by its id and not its kind: the two advisors stand side by side (S314-AC3). A tower opens a card. */
export const insideId = (near: Knockable | null): Inside | null => (near === null || near.kind === "tower" ? null : (near.id as Inside));

/** The panel that shows: the one asked for, only while he stands there, whatever moved him. */
export const looksIn = (asked: Inside | null, near: Knockable | null): Inside | null => (asked !== null && insideId(near) === asked ? asked : null);

/** Looking in or talking (S109-AC1, S110-AC1, S314-AC3): open from a press until it is closed or he walks away. The Plain
 * view has no walking, so there a press names what to open (S109-AC13, S110-AC10, S314-AC7). */
export function useLookIn(near: Knockable | null, plain: boolean) {
  const [asked, setAsked] = useState<Inside | null>(null);
  const id = insideId(near);
  useEffect(() => setAsked(null), [id, plain]);
  return { open: plain ? asked : looksIn(asked, near), ask: setAsked, lookIn: useCallback(() => setAsked(id), [id]), close: useCallback(() => setAsked(null), []) };
}
