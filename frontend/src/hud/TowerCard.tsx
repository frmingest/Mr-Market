// The tower card a knock opens (S107-AC2 to AC5, AC7; plan decisions 4 and 10). It only draws the lines it is
// handed: world/knockLogic.ts writes them from the world answer. Focus lands on the company's name; Esc closes.
import { useEffect, useRef } from "react";
import { knockWords } from "../data/words/knock";
import { cue } from "../engine/sound/bus";
import type { KnockCard } from "./knockPlateLogic";
import type { CardWhy } from "./whyFormLogic";
import { WhyLines } from "./WhyLines";
import { MarkLines, type MarkText } from "./MarkLines";
import { BusinessLine } from "./BusinessLine";
import type { BusinessButtonView } from "./businessView";
import "./hud.css";

/** A further button on the card: "Go in" or "Go out" (S103), "Watch his four days" on Pip's in practice (S102). */
export interface CardExtra {
  readonly label: string;
  readonly onClick: () => void;
}

/** The card last shown. It outlives the component, which goes with the yard. */
let shownId: string | null = null;

export function TowerCard({
  card,
  onClose,
  extra = [],
  why = null,
  onWhy,
  onLookBack,
  covered = false,
  marks = null,
  business = null,
}: {
  card: KnockCard | null;
  onClose: () => void;
  extra?: readonly CardExtra[];
  /** The owner's why on this tower (S104-AC1); null in the practice town and until the whys are read. */
  why?: CardWhy | null;
  onWhy?: () => void;
  onLookBack?: () => void;
  /** A panel opened from the card is on top: the card stays, hidden, and leaves Esc to the panel. */
  covered?: boolean;
  /** The raven's line and the returns record's (S112-AC2, AC6), read after the wall's. */
  marks?: MarkText | null;
  /** The company's business, as a button (S323-AC6); null in the practice town. */
  business?: BusinessButtonView | null;
}) {
  const heading = useRef<HTMLHeadingElement>(null);
  /** The button that opened the panel on top. */
  const opener = useRef<HTMLButtonElement | null>(null);
  const wasCovered = useRef(false);
  const id = card?.id ?? null;

  // When the panel closes the card shows again and focus goes back to the button that opened it (S102-AC7).
  useEffect(() => {
    // An answered look back takes its button away: then the name has focus, as when the card opened.
    if (wasCovered.current && !covered) (opener.current?.isConnected ? opener.current : heading.current)?.focus();
    wasCovered.current = covered;
  }, [covered]);

  useEffect(() => {
    if (id !== null) heading.current?.focus();
  }, [id]);

  // A card that opens was knocked for (S315-AC10). One still open when the yard comes back from the Plain view was not.
  useEffect(() => {
    if (id !== null && shownId !== id) cue("knock");
    shownId = id;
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
      {business !== null ? <BusinessLine line={business} onPress={(e) => void (opener.current = e.currentTarget)} /> : null}
      <p data-testid="tower-card-walls">
        <strong>{card.walls.head}</strong> <span className="tower-card-reason">{card.walls.reason}</span>
      </p>
      <p data-testid="tower-card-size">
        <strong>{card.size.head}</strong> <span className="tower-card-reason">{card.size.reason}</span>
      </p>
      {marks !== null ? (
        // Keyed by tower: the next card opens with its question closed.
        <div key={card.id} data-testid="tower-card-marks">
          <MarkLines text={marks} />
        </div>
      ) : null}
      {card.cart !== null ? <p data-testid="tower-card-cart">{card.cart}</p> : null}
      {why !== null ? (
        <div className="tower-card-why" data-testid="tower-card-why">
          <WhyLines why={why} />
        </div>
      ) : null}
      <div className="tower-card-buttons">
        {why?.lookBack !== undefined ? (
          <button type="button" className="knock-button" onClick={(e) => {
              opener.current = e.currentTarget;
              onLookBack?.();
            }}>
            {why.lookBack.button}
          </button>
        ) : null}
        {why !== null && why.button !== null ? (
          <button type="button" className="knock-button" onClick={(e) => {
              opener.current = e.currentTarget;
              onWhy?.();
            }}>
            {why.button}
          </button>
        ) : null}
        {extra.map((x) => (
          <button key={x.label} type="button" className="knock-button" onClick={(e) => {
              opener.current = e.currentTarget;
              x.onClick();
            }}>
            {x.label}
          </button>
        ))}
        <button type="button" className="knock-button" onClick={onClose}>
          {knockWords.walkOn}
        </button>
      </div>
    </div>
  );
}
