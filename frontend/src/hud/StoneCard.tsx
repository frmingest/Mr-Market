// The wall stone's card (S103-AC5, AC15; plan decision 10). It only draws the lines world/land/landLogic.ts wrote from
// the world answer. Focus lands on its name; Esc or "Walk on" closes it.
import { useEffect, useRef } from "react";
import { knockWords } from "../data/words/knock";
import "./hud.css";

export interface StoneCardProps {
  readonly title: string;
  readonly walls: string;
  /** Null for a fund or an unknown wall. */
  readonly place: string | null;
  readonly reason: string;
  /** Null for a fund or an unknown wall. */
  readonly dated: string | null;
}

export function StoneCard({ card, onClose }: { card: StoneCardProps; onClose: () => void }) {
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => heading.current?.focus(), []);
  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", down);
    return () => window.removeEventListener("keydown", down);
  }, [onClose]);
  return (
    <div className="tower-card" role="dialog" tabIndex={-1} aria-labelledby="stone-card-title" data-testid="stone-card">
      <h2 id="stone-card-title" ref={heading} tabIndex={-1}>
        {card.title}
      </h2>
      <p>
        <strong>{card.walls}</strong>
        {card.place !== null ? ` ${card.place}` : null}
      </p>
      <p className="tower-card-reason">{card.reason}</p>
      {card.dated !== null ? <p>{card.dated}</p> : null}
      <button type="button" className="knock-button" onClick={onClose}>
        {knockWords.walkOn}
      </button>
    </div>
  );
}
