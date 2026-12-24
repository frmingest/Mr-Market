// Mr Market's slate and the worth panel (S101-AC5, AC27, AC28; plan decisions 7 and 8). HTML over the canvas, no 3D.
// It only draws the words it is handed: the world page builds them from plain/cartLines.ts. No live region: the slate
// changes only when the page loads a new world answer (AC18).
import { useCallback, useEffect, useRef, useState } from "react";
import { cartWords } from "../data/words/cart";
import { landWords } from "../places/holding-land/words";
import type { SlateWords } from "../plain/cartLines";
import { useKnockKey } from "./useKnockKey";
import "./hud.css";

export function CartSlate({
  slate,
  keyed = false,
  keysOff = false,
  onOpen,
}: {
  slate: SlateWords | null;
  /** On a company's land by keyboard: K opens the panel, and the button says so (S103 plan decision 9). */
  keyed?: boolean;
  keysOff?: boolean;
  onOpen?: (open: boolean) => void;
}) {
  const [open, setOpen] = useState(false);
  const weigh = useCallback(() => setOpen(true), []);
  useKnockKey(keyed && !open && !keysOff && slate !== null && slate.weigh !== null, weigh);
  useEffect(() => onOpen?.(open), [open, onOpen]);
  const button = useRef<HTMLButtonElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const wasOpen = useRef(false);

  useEffect(() => {
    if (open) heading.current?.focus();
    else if (wasOpen.current) button.current?.focus();
    wasOpen.current = open;
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const down = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", down);
    return () => window.removeEventListener("keydown", down);
  }, [open]);

  if (slate === null) return null;
  // While the panel is open it takes the slate's place, so the two never cover each other on a phone.
  return (
    <>
      <section hidden={open} className="cart-slate" aria-label={slate.spoken} data-testid="cart-slate">
        {slate.name !== null ? <p className="cart-slate-name">{slate.name}</p> : null}
        <p className="cart-slate-line">{slate.line}</p>
        {slate.weigh !== null ? (
          <button ref={button} type="button" className="cart-weigh" aria-expanded={open} onClick={weigh}>
            {keyed ? landWords.keyed.replace("{act}", cartWords.weighIt) : cartWords.weighIt}
          </button>
        ) : null}
      </section>
      {open && slate.weigh !== null ? (
        <div className="weigh-panel" role="dialog" tabIndex={-1} aria-labelledby="weigh-title" data-testid="weigh-panel">
          <h2 id="weigh-title" ref={heading} tabIndex={-1}>
            {cartWords.weigh.title}
          </h2>
          <ul>
            {slate.weigh.map((l, i) => (
              <li key={i}>{l}</li>
            ))}
          </ul>
          <button type="button" className="cart-weigh" onClick={() => setOpen(false)}>
            {cartWords.letHimTalk}
          </button>
        </div>
      ) : null}
    </>
  );
}
