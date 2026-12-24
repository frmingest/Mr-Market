// What the figure stands next to, ten times a second (S107 plan decision 6; S109 plan decision 12).
import { useEffect, useState } from "react";
import { knockables, nearestKnockable, type Knockable } from "./knockables";
import type { PlacedTower } from "./towerLayout";

export function useNear(where: () => { x: number; z: number }, placed: readonly PlacedTower[], market: boolean): Knockable | null {
  const [near, setNear] = useState<Knockable | null>(null);
  useEffect(() => {
    const all = knockables(placed, market);
    const look = () => setNear(nearestKnockable(where(), all));
    look();
    const id = window.setInterval(look, 100);
    return () => window.clearInterval(id);
  }, [where, placed, market]);
  return near;
}
