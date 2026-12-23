// The Book of Wisdom (S108-AC5, AC9, AC11; plan decision 11): a flat panel with two pages, no 3D. It draws only what
// bookLogic returns. Pressing an open page turns to it, one at a time; Back turns back, then closes; Esc closes it all.
import { useCallback, useEffect, useRef, useState } from "react";
import type { PageKey } from "../api/book";
import { bookWords as W } from "../data/words/book";
import { bookView, pageView, type BookLoad } from "./bookLogic";
import { useModal } from "./useModal";
import "./hud.css";

export function BookPanel({ book, onClose, initialPage = null }: { book: BookLoad; onClose: () => void; initialPage?: PageKey | null }) {
  const [at, setAt] = useState<PageKey | null>(initialPage);
  const box = useRef<HTMLDialogElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  useModal(box, heading, onClose);

  // The pressed button leaves with its view: focus goes to the page's heading, and back to its button.
  const left = useRef<PageKey | null>(null);
  useEffect(() => {
    if (at !== null) heading.current?.focus();
    else if (left.current !== null) box.current?.querySelector<HTMLElement>(`[data-page="${left.current}"]`)?.focus();
    left.current = at;
  }, [at]);
  const turnBack = useCallback(() => setAt(null), []);

  const page = at === null ? null : pageView(book, at);
  const view = bookView(book);
  return (
    <dialog ref={box} className="four-days why-form book-panel" role="dialog" tabIndex={-1} aria-labelledby="book-title" data-testid="book" onCancel={(e) => {
        e.preventDefault(); // the phone's back gesture closes it, as Esc does
        onClose();
      }}>
      <h2 id="book-title" ref={heading} tabIndex={-1}>
        {page === null ? W.title : page.title}
      </h2>
      <p role="status" data-testid="book-line">
        {view.line}
      </p>
      {page !== null ? (
        <div data-testid="book-page">
          {page.lesson.map((l) => (
            <p key={l}>{l}</p>
          ))}
          <p>{page.day}</p>
        </div>
      ) : view.entries.length > 0 ? (
        <ul className="book-pages" data-testid="book-pages">
          {view.entries.map((e) => (
            <li key={e.page}>
              {e.how === null ? (
                <button type="button" className="knock-button" data-page={e.page} onClick={() => setAt(e.page)}>
                  {e.title}
                </button>
              ) : (
                <>
                  <strong>{e.title}</strong>
                  <p>{e.how}</p>
                </>
              )}
            </li>
          ))}
        </ul>
      ) : null}
      <button type="button" className="knock-button" onClick={page === null ? onClose : turnBack}>
        {W.back}
      </button>
    </dialog>
  );
}
