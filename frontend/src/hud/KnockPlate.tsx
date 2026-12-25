// The plate by the tower, building or person next to the hero (S107-AC1, AC2, AC7; plan decisions 4 and 5; S109 plan decision 12). HTML over the canvas, no 3D.
// K, a click and a tap all call the one `onKnock` (player-experience rule 13). It hides while the card is open and
// takes focus back when the card closes (S107-AC4).
import { useEffect, useRef } from "react";
import { isKnockKey, plateButton, type PlateKind } from "./knockPlateLogic";
import "./hud.css";

export function KnockPlate({
  name,
  kind = "tower",
  phone,
  cardOpen,
  onKnock,
  keysOff = false,
  takeFocus = false,
  onFocused,
}: {
  name: string | null;
  /** What the name is: it picks the button's words (S109 plan decision 12, S314). */
  kind?: PlateKind;
  phone: boolean;
  cardOpen: boolean;
  onKnock: () => void;
  /** A form or the Book is open: K does nothing (S104-AC10, S108-AC11). */
  keysOff?: boolean;
  /** Back from a company's land: focus the button as after a closed card (S103-AC2). */
  takeFocus?: boolean;
  onFocused?: () => void;
}) {
  const button = useRef<HTMLButtonElement>(null);
  const wasOpen = useRef(false);

  useEffect(() => {
    if (wasOpen.current && !cardOpen) button.current?.focus();
    wasOpen.current = cardOpen;
  }, [cardOpen]);

  useEffect(() => {
    if (!takeFocus || name === null || cardOpen) return;
    button.current?.focus();
    onFocused?.();
  }, [takeFocus, name, cardOpen, onFocused]);

  useEffect(() => {
    if (name === null || keysOff) return;
    const down = (e: KeyboardEvent) => {
      const tag = e.target instanceof Element ? e.target.tagName : undefined;
      if (!isKnockKey(e.code, { alt: e.altKey, ctrl: e.ctrlKey, meta: e.metaKey, shift: e.shiftKey }, tag)) return;
      e.preventDefault();
      onKnock();
    };
    window.addEventListener("keydown", down);
    return () => window.removeEventListener("keydown", down);
  }, [name, onKnock, keysOff]);

  if (name === null) return null;
  const words = plateButton(kind, name, phone);
  return (
    <section hidden={cardOpen} className="knock-plate" data-testid="knock-plate">
      <p className="knock-plate-name">{name}</p>
      <button ref={button} type="button" className="knock-button" aria-label={words.spoken} onClick={onKnock}>
        {words.label}
      </button>
    </section>
  );
}
