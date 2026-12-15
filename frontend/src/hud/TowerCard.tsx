// The tower card a knock opens (S107-AC2 to AC5, AC7; plan decisions 4 and 10). It only draws the lines it is
// handed: world/knockLogic.ts writes them from the world answer. Focus lands on the company's name; Esc closes.
import { useEffect, useRef } from "react";
import { knockWords } from "../data/words/knock";
import type { KnockCard } from "./knockPlateLogic";
import "./hud.css";

export function TowerCard({ card, onClose }: { card: KnockCard | null; onClose: () => void }) {
  const heading = useRef<HTMLHeadingElement>(null);
  const id = card?.id ?? null;

  useEffect(() => {
    if (id !== null) heading.current?.focus();
  }, [id]);

  useEffect(() => {
    if (id === null) return;
    const down = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", down);
    return () => window.removeEventListener("keydown", down);
  }, [id, onClose]);

  if (card === null) return null;
  return (
    <div className="tower-card" role="dialog" aria-labelledby="tower-card-title" data-testid="tower-card">
      <h2 id="tower-card-title" ref={heading} tabIndex={-1}>
        {card.title}
      </h2>
      <p data-testid="tower-card-walls">
        <strong>{card.walls.head}</strong> <span className="tower-card-reason">{card.walls.reason}</span>
      </p>
      <p data-testid="tower-card-size">
        <strong>{card.size.head}</strong> <span className="tower-card-reason">{card.size.reason}</span>
      </p>
      {card.cart !== null ? <p data-testid="tower-card-cart">{card.cart}</p> : null}
      <button type="button" className="knock-button" onClick={onClose}>
        {knockWords.walkOn}
      </button>
    </div>
  );
}
