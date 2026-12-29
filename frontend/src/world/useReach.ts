// What the hero stands next to and what is open by it, for the page (S314 plan decision 8; moved out of WorldPage with
// no change in behaviour): the yard's buildings and people, the yard or a land (S103), the tower card (S107), Mr
// Market's four days (S102), the storm (S111), the ravens and rings' answer (S112) and a building's or a talk's panel. It wires hooks; the rules sit where they did.
import { useCallback, useEffect, useMemo, useState } from "react";
import type { TownSpots } from "../engine/place/townSpots";
import { yardWords } from "../places/practice-yard/words";
import { opensFourDays } from "../places/practice-yard/fourDays";
import { knockCard, towerById } from "./knockLogic";
import { cardButtons, onHisStep } from "./land/goLogic";
import { useLand } from "./land/useLand";
import { LANDS_OPEN } from "./landsOpen";
import type { townView } from "./townView";
import { useBuildings, useNearby } from "./useBuildings";
import { useMarks } from "./useMarks";
import { useStorm } from "./useStorm";
import type { WorldLoad } from "./worldLoad";

export function useReach({
  where,
  spots,
  load,
  town,
  plain,
  cart,
}: {
  /** The hero's spot. */
  where: () => { x: number; z: number };
  /** Where the town's things stand. */
  spots: TownSpots;
  load: WorldLoad;
  town: ReturnType<typeof townView>;
  /** The Plain view is open. */
  plain: boolean;
  /** The id of the tower on Mr Market's cart today. */
  cart: string | null;
}) {
  const { shapes, panels, stands } = useBuildings(load, spots); // S109, S110: the marketplace and the library, in the real town only
  // The people's figures have drawn (S314-AC5): only then are they solid and have a plate.
  const [peopleDrawn, setPeopleDrawn] = useState(false);
  // Knock on a tower (S107, plan decisions 6 to 9): the tower whose card is open.
  const [knockedId, setKnockedId] = useState<string | null>(null);
  const towers = load.kind === "ready" ? load.world.towers : null;
  // S103: the yard or one company's land; on a land the keep is the only tower to knock on.
  const land = useLand({ towers, practice: town.practice, failed: load.kind === "failed", plain, cardId: knockedId });
  const onLand = land.id !== null;
  const [spotOpen, setSpotOpen] = useState(false); // the stone's card or a land's worth panel
  const placed = land.keepList ?? town.layout.placed;
  // What stands next to the hero (S107, plan decision 6; S109): a tower, the keep on a land, a building or an advisor.
  const { near, inside } = useNearby(where, spots, placed, { ...stands, people: peopleDrawn }, onLand, plain);
  const storm = useStorm(inside.open === "bell", load); // S111: only while the bell's panel is open
  const marks = useMarks(load); // S112: the yard's ravens and rings, and their lines
  const nearId = near?.kind === "tower" ? near.id : null;
  const card = useMemo(() => {
    const t = towers ? towerById(towers, knockedId) : null;
    return t ? knockCard(t, onHisStep(onLand, cart, t.id)) : null;
  }, [towers, knockedId, cart, onLand]);
  // Walking out of reach, or next to another tower, closes the card (S107-AC4).
  useEffect(() => {
    if (knockedId !== null && knockedId !== nearId) setKnockedId(null);
  }, [knockedId, nearId]);
  const knock = useCallback(() => setKnockedId(nearId), [nearId]);
  const closeCard = useCallback(() => setKnockedId(null), []);
  // S102: Pip's card in practice opens Mr Market's four days; the card stays, covered, until the panel closes.
  const [fourDays, setFourDays] = useState(false);
  const openFourDays = useCallback(() => setFourDays(true), []);
  const closeFourDays = useCallback(() => setFourDays(false), []);
  const cardExtra = cardButtons({
    open: LANDS_OPEN,
    onLand,
    goIn: () => {
      if (card) land.goIn(card.id);
      closeCard();
    },
    goOut: () => {
      closeCard();
      land.goOut();
    },
    other: opensFourDays(card?.id, town.practice) ? { label: yardWords.fourDays.open, onClick: openFourDays } : null,
  });
  useEffect(() => (setKnockedId(null), setFourDays(false)), [land.id]); // a place left leaves no card or panel behind
  return { shapes, panels, marks, storm, stands, peopleDrawn, setPeopleDrawn, land, onLand, near, inside, card, knock, closeCard, cardExtra, fourDays, closeFourDays, spotOpen, setSpotOpen };
}
