// The yard's two buildings, joined for one drawing (S110 plan decision 7), and what the hero stands next to.
import { useMemo } from "react";
import { joinShapes } from "./libraryParts";
import type { PlacedTower } from "./towerLayout";
import { useLibrary } from "./useLibrary";
import { useMarket } from "./useMarket";
import { useLookIn, useNear } from "./useNear";
import type { WorldLoad } from "./worldLoad";

export function useBuildings(load: WorldLoad) {
  const { hall, panel } = useMarket(load);
  const library = useLibrary(load);
  const shapes = useMemo(() => joinShapes([hall, library.shape]), [hall, library.shape]);
  const market = hall !== null;
  const shelf = library.shape !== null;
  return { shapes, panels: { market: panel, library }, stands: useMemo(() => ({ market, library: shelf }), [market, shelf]) };
}

/** The nearest tower or building (a land has no building), and looking in at a building. */
export function useNearby(where: () => { x: number; z: number }, placed: readonly PlacedTower[], stands: { market: boolean; library: boolean }, onLand: boolean, plain: boolean) {
  const near = useNear(where, placed, stands.market && !onLand, stands.library && !onLand);
  return { near, inside: useLookIn(near, plain) };
}
