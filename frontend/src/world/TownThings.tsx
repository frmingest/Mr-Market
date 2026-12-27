// What a town puts on its ground, the same in the yard and the courtyard (S319-AC5, AC6): the towers with every mark,
// the buildings and stalls, the four people and Mr Market, and what he walks round among them. One source of truth:
// each place gives its spots and draws its own ground, walls and sky.
import { useMemo } from "react";
import type { Box } from "../engine/move/mover";
import type { TownSpots } from "../engine/place/townSpots";
import { peopleBoxes } from "../places/practice-yard/people";
import type { CartLook } from "./cartLogic";
import { cartBoxes } from "./cartParts";
import type { BuildingShape } from "./marketParts";
import type { Mark } from "./markParts";
import { MrMarket } from "./MrMarket";
import { People } from "./People";
import { TownTowers } from "./TownTowers";
import type { TowerLayout } from "./towerLayout";
import type { WhyMark } from "./whyMarks";
import { YardBuildings } from "./YardBuildings";

const NO_MARKS: readonly WhyMark[] = [];
const NO_TOWER_MARKS: readonly Mark[] = [];

export interface TownThingsProps {
  /** Where the cart, the people and the rest stand. */
  spots: TownSpots;
  towers: TowerLayout;
  /** Mr Market's look (S101); null before the world answer, so no cart and no cart collider yet. */
  cart?: CartLook | null;
  /** The poles and flags (S104), placed on the towers at their drawn scale (inDrawScale); none in the practice town and
   * until the whys are read. */
  whyMarks?: readonly WhyMark[];
  /** The ravens and returns rings (S112), one for each drawn tower, at the drawn scale too. */
  towerMarks?: readonly Mark[];
  /** The marketplace (S109) and the library (S110); null in the practice town and until the town is known. */
  buildings?: BuildingShape | null;
  /** The people are solid only while they are drawn; the page keeps the word, as the plate needs it too (S314-AC5). */
  peopleDrawn: boolean;
  onPeopleDrawn: (drawn: boolean) => void;
  /** He rang the bell and chose a fall (S111-AC3): darker sky and rain. Nothing else in the town is told. */
  storm?: boolean;
}

/** The mover's boxes for what the town stands up. */
export function useTownSolids({ spots, towers, cart = null, buildings = null, peopleDrawn }: TownThingsProps): readonly Box[] {
  return useMemo(() => [...towers.boxes, ...peopleBoxes(spots.people, peopleDrawn), ...cartBoxes(cart, spots.cart), ...(buildings?.boxes ?? [])], [spots, towers, peopleDrawn, cart, buildings]);
}

export function TownThings({ spots, towers, cart = null, whyMarks = NO_MARKS, towerMarks = NO_TOWER_MARKS, buildings = null, onPeopleDrawn, shadows }: TownThingsProps & { shadows: boolean }) {
  return (
    <>
      <TownTowers placed={towers.placed} scale={spots.towers.scale} whyMarks={whyMarks} towerMarks={towerMarks} shadows={shadows} />
      <YardBuildings shapes={buildings} />
      <People people={spots.people} shadows={shadows} onDrawn={onPeopleDrawn} />
      <MrMarket look={cart} shadows={shadows} at={spots.cart} />
    </>
  );
}
