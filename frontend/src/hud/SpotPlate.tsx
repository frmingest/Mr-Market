// The plate at a spot on a company's land (S103-AC2, AC5, AC15; plan decision 10): the gate's or the wall stone's name
// and its act, by K, click or tap, all one `onAct`. It draws the words world/land/landLogic.ts wrote; HTML, no 3D.
// It hides while the spot's card is open and takes focus back when the card closes, as the Knock plate does.
import { useEffect, useRef } from "react";
import { useKnockKey } from "./useKnockKey";
import "./hud.css";

export function SpotPlate({
  plate,
  onAct,
  cardOpen = false,
  keysOff = false,
}: {
  plate: { readonly name: string; readonly act: string } | null;
  onAct: () => void;
  cardOpen?: boolean;
  /** A form is open: K does nothing. */
  keysOff?: boolean;
}) {
  const button = useRef<HTMLButtonElement>(null);
  const wasOpen = useRef(false);
  useEffect(() => {
    if (wasOpen.current && !cardOpen) button.current?.focus();
    wasOpen.current = cardOpen;
  }, [cardOpen]);
  useKnockKey(plate !== null && !cardOpen && !keysOff, onAct);

  if (plate === null) return null;
  return (
    <section hidden={cardOpen} className="knock-plate" data-testid="spot-plate">
      <p className="knock-plate-name">{plate.name}</p>
      <button ref={button} type="button" className="knock-button" onClick={onAct}>
        {plate.act}
      </button>
    </section>
  );
}
