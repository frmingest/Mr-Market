// A land's own plates and cards (S103-AC2, AC5, AC6, AC15; plan decisions 9 and 10): the gate, the wall stone and Mr
// Market's slate. At most one shows, because the spots stand over 4 m apart; walking away closes what is open. The
// keep's door is the yard's own Knock plate and card. Words come from landLogic and S101's slate.
import { useCallback, useEffect, useMemo, useState } from "react";
import { CartSlate } from "../../hud/CartSlate";
import { SpotPlate } from "../../hud/SpotPlate";
import { StoneCard } from "../../hud/StoneCard";
import { slateFor, type CartTowerFacts } from "../../plain/cartLines";
import { landWords } from "../../places/holding-land/words";
import { knownMood } from "../cartLogic";
import { spotPlate, stoneCard, type LandTower, type SpotId } from "./landLogic";

export function LandHud({
  tower,
  spot,
  phone,
  keysOff,
  onGoOut,
  onPanel,
}: {
  tower: LandTower & CartTowerFacts;
  /** The spot next to the hero, or null. */
  spot: SpotId | null;
  phone: boolean;
  keysOff: boolean;
  onGoOut: () => void;
  /** The stone's card or the worth panel is open: the phone's stick steps aside. */
  onPanel: (open: boolean) => void;
}) {
  const [reading, setReading] = useState(false);
  const [weighing, setWeighing] = useState(false);
  const read = useCallback(() => setReading(true), []);
  const walkOn = useCallback(() => setReading(false), []);
  useEffect(() => {
    if (spot !== "stone") setReading(false);
    if (spot !== "cart") setWeighing(false);
  }, [spot]);
  const open = reading || weighing;
  useEffect(() => {
    onPanel(open);
    return () => onPanel(false);
  }, [open, onPanel]);
  const slate = useMemo(() => slateFor(knownMood(tower.mood.value), tower), [tower]);

  // One plate for the gate and another for the stone, so a closed card's focus never lands on the gate.
  return (
    <>
      <SpotPlate key={spot} plate={spot === "gate" || spot === "stone" ? spotPlate(spot, phone, undefined) : null} onAct={spot === "gate" ? onGoOut : read} cardOpen={reading} keysOff={keysOff} />
      {reading && spot === "stone" ? <StoneCard card={{ title: landWords.stone, ...stoneCard(tower) }} onClose={walkOn} /> : null}
      {spot === "cart" ? <CartSlate slate={slate} keyed={!phone} keysOff={keysOff} onOpen={setWeighing} /> : null}
    </>
  );
}
