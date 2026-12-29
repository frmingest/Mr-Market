// What the newcomer's guide (S201) sees, for the page: the town's state and what the figure stands next to, by S302's
// one reach.
import { useCallback, useMemo, useRef } from "react";
import { nearKind } from "./nearestTower";
import type { NearKind } from "./nearWatch";
import { guideTown, type TownView } from "./townView";
import type { WorldLoad } from "./worldLoad";

export function useGuideNear(load: WorldLoad, town: TownView, where: () => { x: number; z: number }) {
  const guideSees = useMemo(() => guideTown(load, town), [load, town]);
  const nearNow = useCallback(() => nearKind(where(), town.layout.placed), [town, where]);
  // The frame loop says when that changes, in the frame it happens (plan decision 6); the guide listens while on.
  const nearListener = useRef<((near: NearKind) => void) | null>(null);
  const nearChanged = useCallback((near: NearKind) => nearListener.current?.(near), []);
  const watchNear = useCallback((listen: (near: NearKind) => void) => {
    nearListener.current = listen;
    return () => {
      if (nearListener.current === listen) nearListener.current = null;
    };
  }, []);
  return { guideSees, nearNow, nearChanged, watchNear };
}
