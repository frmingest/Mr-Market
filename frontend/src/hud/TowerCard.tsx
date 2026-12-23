// The tower card a knock opens (S107-AC2 to AC5, AC7; plan decisions 4 and 10). It only draws the lines it is
// handed: world/knockLogic.ts writes them from the world answer. Focus lands on the company's name; Esc closes.
import { useEffect, useRef } from "react";
import { knockWords } from "../data/words/knock";
import { whyWords } from "../data/words/why";
import type { KnockCard } from "./knockPlateLogic";
import type { CardWhy } from "./whyFormLogic";
import "./hud.css";

/** A second button on the card, e.g. "Watch his four days" on Pip's card in practice (S102 plan decision 5). */
export interface CardExtra {
  readonly label: string;
  readonly onClick: () => void;
}

export function TowerCard({
  card,
  onClose,
  extra = null,
  why = null,
  onWhy,
  covered = false,
}: {
  card: KnockCard | null;
  onClose: () => void;
  extra?: CardExtra | null;
  /** The owner's why on this tower (S104-AC1); null in the practice town and until the whys are read. */
  why?: CardWhy | null;
  onWhy?: () => void;
  /** A panel opened from the card is on top: the card stays, hidden, and leaves Esc to the panel. */
  covered?: boolean;
}) {
  const heading = useRef<HTMLHeadingElement>(null);
  /** The button that opened the panel on top. */
  const opener = useRef<HTMLButtonElement | null>(null);
  const wasCovered = useRef(false);
  const id = card?.id ?? null;

  // When the panel closes the card shows again and focus goes back to the button that opened it (S102-AC7).
  useEffect(() => {
    if (wasCovered.current && !covered) opener.current?.focus();
    wasCovered.current = covered;
  }, [covered]);

  useEffect(() => {
    if (id !== null) heading.current?.focus();
  }, [id]);

  useEffect(() => {
    if (id === null || covered) return;
    const down = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", down);
    return () => window.removeEventListener("keydown", down);
  }, [id, covered, onClose]);

  if (card === null) return null;
  return (
    <div className="tower-card" role="dialog" tabIndex={-1} aria-labelledby="tower-card-title" data-testid="tower-card" hidden={covered}>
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
      {why !== null ? (
        <div className="tower-card-why" data-testid="tower-card-why">
          <p>{why.line}</p>
          {why.lines !== null ? (
            <>
              <p>
                <strong>{whyWords.why}:</strong> {why.lines.why}
              </p>
              <p>
                <strong>{whyWords.wrongIf}:</strong> {why.lines.wrongIf}
              </p>
            </>
          ) : null}
        </div>
      ) : null}
      {why !== null && why.button !== null ? (
        <button type="button" className="knock-button" onClick={(e) => {
            opener.current = e.currentTarget;
            onWhy?.();
          }}>
          {why.button}
        </button>
      ) : null}
      {extra !== null ? (
        <button type="button" className="knock-button" onClick={(e) => {
            opener.current = e.currentTarget;
            extra.onClick();
          }}>
          {extra.label}
        </button>
      ) : null}
      <button type="button" className="knock-button" onClick={onClose}>
        {knockWords.walkOn}
      </button>
    </div>
  );
}
