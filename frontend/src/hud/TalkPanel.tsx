// An advisor's panel (S314-AC3, AC7; plan decision 7): his name, one line, "Another" and "Walk on". A modal dialog, so
// nothing behind it can be pressed and the hero stands. The line is put in after it opens, so a screen reader reads it
// once, as it reads each new one. It counts and stores nothing.
import { useEffect, useRef, useState } from "react";
import { peopleWords as W } from "../data/words/people";
import { useModal } from "./useModal";
import "./hud.css";
import "./talk.css";

export function TalkPanel({
  name,
  lines,
  first,
  next,
  onClose,
}: {
  name: string;
  lines: readonly string[];
  /** The line it opens on, and the one after a given one (world/talkLogic). */
  first: number;
  next: (at: number, count: number) => number;
  onClose: () => void;
}) {
  const [at, setAt] = useState(first);
  const [said, setSaid] = useState("");
  useEffect(() => setSaid(lines[at] ?? ""), [lines, at]);
  const box = useRef<HTMLDialogElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  useModal(box, heading, onClose);
  return (
    <dialog ref={box} className="four-days talk-panel" aria-labelledby="talk-title" data-testid="talk-panel">
      <h2 id="talk-title" ref={heading} tabIndex={-1}>
        {name}
      </h2>
      <p className="talk-line" role="status" data-testid="talk-line">
        {said}
      </p>
      <div className="talk-buttons">
        <button type="button" className="knock-button" onClick={() => setAt((i) => next(i, lines.length))}>
          {W.another}
        </button>
        <button type="button" className="knock-button" onClick={onClose}>
          {W.walkOn}
        </button>
      </div>
    </dialog>
  );
}
