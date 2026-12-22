// The "What changed?" card (S105-AC1, AC5 to AC7; plan decision 9). HTML over the canvas, no 3D, no motion, no
// sound. Focus lands on his line; an answer swaps the three buttons for one result line; Escape or Close puts focus
// back where it was. It only draws the words it is handed (world/useWhatChanged.ts builds them), and sends nothing.
import { useEffect, useRef } from "react";
import { whatChangedWords as W } from "../data/words/whatChanged";
import "./hud.css";

/** What the card shows: his line, the three answers in their order, and the result line once one is picked. */
export interface CardWords {
  readonly line: string;
  readonly answers: readonly { readonly id: string; readonly label: string }[];
  readonly result: string | null;
}

export type CardState = "none" | "open" | "answered";

interface Props {
  words: CardWords | null;
  onPick: (id: string) => void;
  onClose: () => void;
  onState: (s: CardState) => void;
}

export function WhatChangedCard({ words, onPick, onClose, onState }: Props) {
  const line = useRef<HTMLParagraphElement>(null);
  const result = useRef<HTMLParagraphElement>(null);
  const before = useRef<Element | null>(null);
  const open = words !== null;
  const answered = words?.result != null;

  useEffect(() => {
    onState(open ? (answered ? "answered" : "open") : "none");
  }, [open, answered, onState]);

  useEffect(() => {
    if (!open) return;
    before.current = document.activeElement;
    line.current?.focus();
    const down = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", down);
    return () => {
      window.removeEventListener("keydown", down);
      const back = before.current;
      if (back instanceof HTMLElement && back.isConnected && back !== document.body) back.focus();
    };
  }, [open, onClose]);

  useEffect(() => {
    if (answered) result.current?.focus();
  }, [answered]);

  if (words === null) return null;
  return (
    <div className="what-changed" role="dialog" tabIndex={-1} aria-labelledby="what-changed-line" data-testid="what-changed">
      <p id="what-changed-line" className="what-changed-line" ref={line} tabIndex={-1}>
        {words.line}
      </p>
      {words.result === null ? (
        <div className="what-changed-answers">
          {words.answers.map((a) => (
            <button key={a.id} type="button" className="cart-weigh" onClick={() => onPick(a.id)}>
              {a.label}
            </button>
          ))}
        </div>
      ) : (
        <p className="what-changed-result" ref={result} tabIndex={-1} data-testid="what-changed-result">
          {words.result}
        </p>
      )}
      <button type="button" className="cart-weigh" onClick={onClose}>
        {W.close}
      </button>
    </div>
  );
}
