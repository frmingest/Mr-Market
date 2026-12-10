// The fog reason of the tower the figure stands next to (S302-AC4, plan decision 8). Reads the figure's spot
// 4 times a second, like the developer view; the pure choice is fogReasonNear. A polite region says each new line once.
import { useEffect, useState } from "react";
import { fogReasonNear } from "./nearestTower";
import type { PlacedTower } from "./towerLayout";

export function TowerReason({ placed, where }: { placed: readonly PlacedTower[]; where: () => { x: number; z: number } }) {
  const [line, setLine] = useState<string | null>(null);
  useEffect(() => {
    if (placed.length === 0) {
      setLine(null);
      return;
    }
    const id = window.setInterval(() => setLine(fogReasonNear(where(), placed)), 250);
    return () => window.clearInterval(id);
  }, [placed, where]);
  return (
    <p className="tower-reason" role="status" aria-live="polite" data-testid="tower-reason">
      {line ?? ""}
    </p>
  );
}
