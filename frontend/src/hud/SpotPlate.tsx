// The plate at a spot on a company's land (S103-AC2, AC11; plan decision 10). Today the gate's: its name and its act,
// by K, click or tap, all one `onAct`. It draws the words world/land/landLogic.ts wrote; HTML, no 3D.
import { useEffect } from "react";
import { isKnockKey } from "./knockPlateLogic";
import "./hud.css";

export function SpotPlate({ plate, onAct }: { plate: { readonly name: string; readonly act: string } | null; onAct: () => void }) {
  const shown = plate !== null;
  useEffect(() => {
    if (!shown) return;
    const down = (e: KeyboardEvent) => {
      const tag = e.target instanceof Element ? e.target.tagName : undefined;
      if (e.repeat || !isKnockKey(e.code, { alt: e.altKey, ctrl: e.ctrlKey, meta: e.metaKey, shift: e.shiftKey }, tag)) return;
      e.preventDefault();
      onAct();
    };
    window.addEventListener("keydown", down);
    return () => window.removeEventListener("keydown", down);
  }, [shown, onAct]);

  if (plate === null) return null;
  return (
    <section className="knock-plate" data-testid="spot-plate">
      <p className="knock-plate-name">{plate.name}</p>
      <button type="button" className="knock-button" onClick={onAct}>
        {plate.act}
      </button>
    </section>
  );
}
