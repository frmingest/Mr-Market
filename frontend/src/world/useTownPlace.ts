// Which place the page shows, and its town for the world answer (S319 plan decision 2). Today there is one: the yard.
// The place is one fixed object, so nothing that reads its spots redraws by it.
import { useEffect, useMemo } from "react";
import type { TownSpots } from "../engine/place/townSpots";
import { yardSpots } from "../places/practice-yard/plan";
import { yardWords } from "../places/practice-yard/words";
import { shared } from "./hookBridge";
import { townView } from "./townView";
import { useWorld } from "./useWorld";

export interface TownPlace {
  readonly name: string;
  readonly spots: TownSpots;
}

const YARD: TownPlace = Object.freeze({ name: yardWords.name, spots: yardSpots });

export function useTownPlace() {
  const { load, refetch } = useWorld();
  const place = YARD;
  const town = useMemo(() => townView(load, place.spots.towers), [load, place]);
  useEffect(() => void (shared.towerCount = town.towerCount), [town]);
  return { place, load, refetch, town };
}
