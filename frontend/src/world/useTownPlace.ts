// Which place the page shows, and its town for the world answer (S319 plan decision 2). Everyone gets the yard until
// the courtyard is opened; a test build may ask for it by the address. The place is one fixed object for the visit, so
// nothing that reads its spots redraws by it.
import { useEffect, useMemo, useState } from "react";
import type { TownSpots } from "../engine/place/townSpots";
import { courtyardSpots } from "../places/courtyard/plan";
import { courtyardWords } from "../places/courtyard/words";
import { yardSpots } from "../places/practice-yard/plan";
import { yardWords } from "../places/practice-yard/words";
import { shared } from "./hookBridge";
import { NOT_ASKED, testPlace } from "./testPlace";
import { townView } from "./townView";
import { useWorld } from "./useWorld";

export interface TownPlace {
  readonly id: "yard" | "courtyard";
  readonly name: string;
  readonly spots: TownSpots;
}

const YARD: TownPlace = Object.freeze({ id: "yard", name: yardWords.name, spots: yardSpots });
const COURTYARD: TownPlace = Object.freeze({ id: "courtyard", name: courtyardWords.name, spots: courtyardSpots });

/** The yard, unless a test build's address asks otherwise; `?at=x,z` moves the arrival there, facing as before. */
function choose(): TownPlace {
  // Written out under the mode check, so a release build drops the query.
  const asked = import.meta.env.MODE === "e2e" ? testPlace(window.location.search) : NOT_ASKED;
  const place = asked.place === "courtyard" ? COURTYARD : YARD;
  return asked.at ? { ...place, spots: { ...place.spots, arrival: { ...place.spots.arrival, ...asked.at } } } : place;
}

export function useTownPlace() {
  const { load, refetch } = useWorld();
  const [place] = useState(choose);
  const town = useMemo(() => townView(load, place.spots.towers), [load, place]);
  useEffect(() => void (shared.towerCount = town.towerCount), [town]);
  return { place, load, refetch, town };
}
