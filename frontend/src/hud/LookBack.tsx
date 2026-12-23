// The look back (S108-AC3, AC4, AC7, AC9, AC11; plan decision 12): his own two lines, the wall then and now, and three
// answers. Pressing one stores it; another replaces it while this stays open. Every answer looks and reads the same.
import { useEffect, useRef } from "react";
import type { Choice } from "../api/lookBack";
import { bookWords } from "../data/words/book";
import { lookBackWords as W } from "../data/words/lookBack";
import { whyWords } from "../data/words/why";
import { WhyLines } from "./WhyLines";
import { sayings, type LookBackSave, type LookBackView, type WallSaid } from "./lookBackView";
import { useModal } from "./useModal";
import "./hud.css";

const CHOICES = Object.keys(W.choices) as Choice[];

function Wall({ when, wall }: { when: string; wall: WallSaid }) {
  return (
    <p>
      <strong>
        {when}: {wall.head}
      </strong>{" "}
      {wall.reason}
      <br />
      {wall.statement}
    </p>
  );
}

export function LookBack({ view, save, onPick, onNewWhy, onClose }: { view: LookBackView; save: LookBackSave; onPick: (c: Choice) => void; onNewWhy: () => void; onClose: () => void }) {
  const box = useRef<HTMLDialogElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  useModal(box, heading, onClose);
  const said = useRef<HTMLDivElement>(null);
  const last = useRef<Choice | null>(null);
  const { lines, again } = sayings(save);
  const shown = lines.length > 0;
  useEffect(() => {
    if (shown) said.current?.scrollIntoView({ block: "nearest" }); // below the fold on a small phone
  }, [shown]);
  const busy = save.state === "sending";
  const pick = (c: Choice) => {
    if (busy) return;
    last.current = c;
    onPick(c);
  };
  return (
    <dialog ref={box} className="four-days why-form look-back" role="dialog" tabIndex={-1} aria-labelledby="look-back-title" data-testid="look-back">
      <h2 id="look-back-title" ref={heading} tabIndex={-1}>
        {W.open}: {view.name}
      </h2>
      <WhyLines why={view.why} />
      <div data-testid="look-back-walls">
        <Wall when={W.then} wall={view.then} />
        <Wall when={W.now} wall={view.now} />
      </div>
      {save.state !== "refused" ? (
        <div className="four-days-answers" role="group" aria-label={W.open}>
          {CHOICES.map((c) => (
            // Not `disabled` while sending: a disabled button drops focus out of the panel.
            <button key={c} type="button" className="knock-button" aria-pressed={save.choice === c} aria-disabled={busy} onClick={() => pick(c)}>
              {W.choices[c]}
            </button>
          ))}
        </div>
      ) : null}
      <div ref={said} className="book-note">
        <div role="status" data-testid="look-back-said">
          {lines.map((l) => (
            <p key={l}>{l}</p>
          ))}
        </div>
        {again ? (
          <button type="button" className="knock-button" onClick={() => {
              const c = last.current;
              if (c === null) return;
              heading.current?.focus(); // the button leaves once it is pressed
              pick(c);
            }}>
            {bookWords.again}
          </button>
        ) : null}
      </div>
      {save.choice !== null ? (
        <button type="button" className="knock-button" onClick={onNewWhy}>
          {whyWords.openAgain}
        </button>
      ) : null}{" "}
      <button type="button" className="knock-button" onClick={onClose}>
        {whyWords.back}
      </button>
    </dialog>
  );
}
