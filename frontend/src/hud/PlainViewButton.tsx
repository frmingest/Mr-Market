// The one Plain view control, in the yard and in the Plain view (S301-AC11; player-experience rule 12 and 32).
// V and a tap both call `onToggle`. It stays in one place in the tree, so keyboard focus survives the switch.
import { useEffect } from "react";
import { shellWords } from "../data/words/shell";
import { isPlainViewKey } from "./plainViewLogic";
import "./hud.css";

export function PlainViewButton({ open, onToggle }: { open: boolean; onToggle: () => void }) {
  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      const tag = e.target instanceof Element ? e.target.tagName : undefined;
      if (!isPlainViewKey(e, tag)) return;
      e.preventDefault();
      onToggle();
    };
    window.addEventListener("keydown", down);
    return () => window.removeEventListener("keydown", down);
  }, [onToggle]);

  return (
    <button type="button" className="plain-view-button" aria-pressed={open} data-testid="plain-view-button" onClick={onToggle}>
      {shellWords.plainView}
    </button>
  );
}
