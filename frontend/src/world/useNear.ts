// What the figure stands next to, ten times a second (S107 plan decision 6; S109 plan decision 12).
import { useCallback, useEffect, useState } from "react";
import { knockables, nearestKnockable, type Knockable } from "./knockables";
import type { PlacedTower } from "./towerLayout";

export function useNear(where: () => { x: number; z: number }, placed: readonly PlacedTower[], market: boolean, library: boolean): Knockable | null {
  const [near, setNear] = useState<Knockable | null>(null);
  useEffect(() => {
    const all = knockables(placed, market, library);
    const look = () => setNear(nearestKnockable(where(), all));
    look();
    const id = window.setInterval(look, 100);
    return () => window.clearInterval(id);
  }, [where, placed, market, library]);
  return near;
}

export type Building = Exclude<Knockable["kind"], "tower">;

/** The building whose panel shows: the one asked for, only while he stands there, whatever moved him. */
export const looksIn = (asked: Building | null, near: Knockable | null): Building | null => (asked !== null && near?.kind === asked ? asked : null);

/** Looking in at a building (S109-AC1, S110-AC1): open from a press until it is closed or he walks away. The Plain view
 * has no walking, so there a press names its building (S109-AC13, S110-AC10). */
export function useLookIn(near: Knockable | null, plain: boolean) {
  const [asked, setAsked] = useState<Building | null>(null);
  const kind = near === null || near.kind === "tower" ? null : near.kind;
  useEffect(() => setAsked(null), [kind, plain]);
  return { open: plain ? asked : looksIn(asked, near), ask: setAsked, lookIn: useCallback(() => setAsked(kind), [kind]), close: useCallback(() => setAsked(null), []) };
}
