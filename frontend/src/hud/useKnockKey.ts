// K at a spot does what a click or a tap on its button does (S103-AC15; player-experience rule 13).
import { useEffect } from "react";
import { isKnockKey } from "./knockPlateLogic";

export function useKnockKey(on: boolean, onAct: () => void): void {
  useEffect(() => {
    if (!on) return;
    const down = (e: KeyboardEvent) => {
      const tag = e.target instanceof Element ? e.target.tagName : undefined;
      if (e.repeat || !isKnockKey(e.code, { alt: e.altKey, ctrl: e.ctrlKey, meta: e.metaKey, shift: e.shiftKey }, tag)) return;
      e.preventDefault();
      onAct();
    };
    window.addEventListener("keydown", down);
    return () => window.removeEventListener("keydown", down);
  }, [on, onAct]);
}
