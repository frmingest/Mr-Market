// The one Plain view control, in the yard and in the Plain view (S301-AC11; player-experience rule 12 and 32).
// V and a tap both call `onToggle`. It stays in one place in the tree, so keyboard focus survives the switch.
import { useEffect } from "react";
import { shellWords } from "../data/words/shell";
import { isPlainViewKey } from "./plainViewLogic";
import "./hud.css";

export function PlainViewButton({ open, onToggle, keysOff = false }: { open: boolean; onToggle: () => void; /** A form is open: V does nothing (S104-AC10). */ keysOff?: boolean }) {
  useEffect(() => {
    if (keysOff) return;
    const down = (e: KeyboardEvent) => {
      const tag = e.target instanceof Element ? e.target.tagName : undefined;
      if (!isPlainViewKey(e, tag)) return;
      e.preventDefault();
      onToggle();
    };
    window.addEventListener("keydown", down);
    return () => window.removeEventListener("keydown", down);
  }, [onToggle, keysOff]);

  return (
    <button type="button" className="plain-view-button" aria-pressed={open} data-testid="plain-view-button" onClick={onToggle}>
      {shellWords.plainView}
    </button>
  );
}
