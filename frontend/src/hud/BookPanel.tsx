// The Book of Wisdom (S108-AC5, AC6, AC9, AC11; plan decisions 8, 9 and 11): a flat panel with two pages, no 3D. It
// draws only what bookLogic returns. Pressing an open page turns to it, one at a time; Back turns back, then closes.
// Mr Market's four days play inside it, marked Practice; Esc closes them first, then the Book.
import { useCallback, useEffect, useRef, useState } from "react";
import type { PageKey } from "../api/book";
import { bookWords as W } from "../data/words/book";
import { cue } from "../engine/sound/bus";
import { cleanRun, type Answer } from "../places/practice-yard/fourDays";
import { yardWords } from "../places/practice-yard/words";
import { FourDaysPanel } from "./FourDaysPanel";
import { PracticeBadge } from "./PracticeBadge";
import { NO_SAVE, bookView, pageView, saveLine, turnsAPage, type BookLoad, type PageSave } from "./bookLogic";
import { useModal } from "./useModal";
import "./hud.css";

export function BookPanel({
  book,
  save = NO_SAVE,
  onClean = () => {},
  onSeen = () => {},
  onClose,
  initialPage = null,
  initiallyPlaying = false,
}: {
  book: BookLoad;
  /** Where the saving of the moods page stands, kept by the page. */
  save?: PageSave;
  /** Four right first picks in one play, or "Try again" after a save that failed. */
  onClean?: () => void;
  /** The owner moves on inside the Book: a cheer already shown is not shown again. */
  onSeen?: () => void;
  onClose: () => void;
  initialPage?: PageKey | null;
  initiallyPlaying?: boolean;
}) {
  const [at, setAt] = useState<PageKey | null>(initialPage);
  const [playing, setPlaying] = useState(initiallyPlaying);
  const box = useRef<HTMLDialogElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const stop = useCallback(() => {
    setPlaying(false);
    onSeen();
  }, [onSeen]);
  useModal(box, heading, playing ? stop : onClose);
  // A page is heard as the Book opens and at each page turned to (S315-AC10).
  const heardAt = useRef<PageKey | null | undefined>(undefined);
  useEffect(() => {
    if (turnsAPage(heardAt.current, at)) cue("page");
    heardAt.current = at;
  }, [at]);

  // The pressed button leaves with its view: focus goes to the page's heading, and back to its button.
  const left = useRef<PageKey | null>(null);
  useEffect(() => {
    if (at !== null) heading.current?.focus();
    else if (left.current !== null) box.current?.querySelector<HTMLElement>(`[data-page="${left.current}"]`)?.focus();
    left.current = at;
  }, [at]);
  // After the four days, to the button that opened them, or to the page they opened.
  const played = useRef(false);
  useEffect(() => {
    if (played.current && !playing) box.current?.querySelector<HTMLElement>('[data-watch], [data-page="moods"]')?.focus();
    played.current = playing;
  }, [playing]);
  // A save that lands late takes the focused button away with the closed page's line.
  useEffect(() => {
    if (document.activeElement === document.body) box.current?.querySelector<HTMLElement>('[data-page="moods"]')?.focus();
  }, [book]);
  const turnBack = useCallback(() => setAt(null), []);
  const finish = useCallback((picks: readonly Answer[]) => void (cleanRun(picks) && onClean()), [onClean]);

  const page = at === null ? null : pageView(book, at);
  const view = bookView(book);
  const { line, again } = saveLine(save);
  const said = useRef<HTMLParagraphElement>(null);
  useEffect(() => {
    if (line !== null) said.current?.parentElement?.scrollIntoView({ block: "nearest" }); // below the fold on a small phone
  }, [line]);
  const retry = () => {
    said.current?.focus(); // the button leaves once it is pressed
    onClean();
  };
  const note = (
    <div className="book-note">
      <p ref={said} role="status" tabIndex={-1} data-testid="book-note">
        {line}
      </p>
      {again ? (
        <button type="button" className="knock-button" onClick={retry}>
          {W.again}
        </button>
      ) : null}
    </div>
  );
  const watch = (
    <button type="button" className="knock-button" data-watch onClick={() => {
        setPlaying(true);
        onSeen();
      }}>
      {yardWords.fourDays.open}
    </button>
  );
  return (
    <dialog ref={box} className="four-days why-form book-panel" role="dialog" tabIndex={-1} aria-label={playing ? W.title : undefined} aria-labelledby={playing ? undefined : "book-title"} data-testid="book">
      {playing ? (
        <>
          <PracticeBadge show />
          <FourDaysPanel inline back={W.back} onClose={stop} onFinish={finish} note={note} />
        </>
      ) : (
        <>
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
              {at === "moods" ? watch : null}
            </div>
          ) : view.entries.length > 0 ? (
            <ul className="book-pages" data-testid="book-pages">
              {view.entries.map((e) => (
                <li key={e.page}>
                  {e.how === null ? (
                    <button type="button" className="knock-button" data-page={e.page} onClick={() => {
                      setAt(e.page);
                      onSeen();
                    }}>
                      {e.title}
                    </button>
                  ) : (
                    <>
                      <strong>{e.title}</strong>
                      <p>{e.how}</p>
                      {e.page === "moods" ? watch : null}
                    </>
                  )}
                </li>
              ))}
            </ul>
          ) : null}
          {note}
          <button type="button" className="knock-button" onClick={page === null ? onClose : turnBack}>
            {W.back}
          </button>
        </>
      )}
    </dialog>
  );
}
