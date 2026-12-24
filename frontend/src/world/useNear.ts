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

/** The panel shows only while he stands there, whatever moved him. */
export const looksIn = (asked: boolean, near: Knockable | null): boolean => asked && near?.kind === "market";

/** Looking in at the marketplace (S109-AC1): open from a press until it is closed or he walks away. */
export function useLookIn(near: Knockable | null): { open: boolean; lookIn: () => void; close: () => void } {
  const [asked, setAsked] = useState(false);
  const there = near?.kind === "market";
  useEffect(() => {
    if (!there) setAsked(false);
  }, [there]);
  return { open: looksIn(asked, near), lookIn: useCallback(() => setAsked(true), []), close: useCallback(() => setAsked(false), []) };
}
