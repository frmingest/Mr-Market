// The yard's two buildings and the storm bell, joined for one drawing (S110 plan decision 7, S111 plan decision 6), and
// what the hero stands next to. The advisors stand there too once their file has drawn (S314).
import { useMemo } from "react";
import { BELL_SHAPE } from "./bellParts";
import { standingThings } from "./knockables";
import { joinShapes } from "./libraryParts";
import type { PlacedTower } from "./towerLayout";
import { useLibrary } from "./useLibrary";
import { useMarket } from "./useMarket";
import { useLookIn, useNear } from "./useNear";
import type { WorldLoad } from "./worldLoad";

export function useBuildings(load: WorldLoad) {
  const { hall, panel } = useMarket(load);
  const library = useLibrary(load);
  const shapes = useMemo(() => joinShapes([hall, library.shape, BELL_SHAPE]), [hall, library.shape]);
  const market = hall !== null;
  const shelf = library.shape !== null;
  return { shapes, panels: { market: panel, library }, stands: useMemo(() => ({ market, library: shelf }), [market, shelf]) };
}

/** The nearest tower, building or advisor (a land has only its keep), and what is open by all but the first. */
export function useNearby(where: () => { x: number; z: number }, placed: readonly PlacedTower[], stands: { market: boolean; library: boolean; people: boolean }, onLand: boolean, plain: boolean) {
  const { market, library, people } = stands;
  const others = useMemo(() => (onLand ? [] : standingThings({ market, library, people, bell: true })), [onLand, market, library, people]);
  const near = useNear(where, placed, others);
  return { near, inside: useLookIn(near, plain) };
}
