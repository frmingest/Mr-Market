// Mr Market's four days at Pip's Lemonade (S102-AC2 to AC4, AC6, AC7; plan decision 4). One dialog plays the
// four days, then the lessons. It draws only what places/practice-yard/fourDays.ts writes; it fetches nothing and
// stores nothing, so every opening starts at Monday. Esc or "Back to the yard" closes it; focus moves to each
// day's heading and to the result of an answer (the answered button is disabled and would drop it), and on close goes back to the button that opened it when that button is still in the page.
import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { DAYS, dayLines, judge, type Answer } from "../places/practice-yard/fourDays";
import { yardWords } from "../places/practice-yard/words";
import "./hud.css";

const W = yardWords.fourDays;

export function FourDaysPanel({
  onClose,
  inline = false,
  back = W.back,
  onFinish,
  note,
}: {
  onClose: () => void;
  inline?: boolean;
  /** What the closing button says; the Book closes back to itself. */
  back?: string;
  /** Hears the four picks when the last day is answered (S108-AC6). The practice town passes none, so nothing leaves the panel (S102-AC6). */
  onFinish?: (picks: readonly Answer[]) => void;
  /** What the Book has to say, above the closing button. */
  note?: ReactNode;
}) {
  const [day, setDay] = useState(0);
  const [pick, setPick] = useState<Answer | null>(null);
  const picks = useRef<Answer[]>([]); // each day's one pick, as the buttons lock after it
  const heading = useRef<HTMLHeadingElement>(null);
  const resultLine = useRef<HTMLParagraphElement>(null);
  const opener = useRef<Element | null>(null);

  // The opener is the element that had focus when the panel mounted; on close focus goes back to it.
  useEffect(() => {
    opener.current = document.activeElement;
    return () => {
      // A covered tower card's button is still hidden here; the card's own effect focuses it once it shows.
      const back = opener.current;
      if (back instanceof HTMLElement && back.isConnected && back.closest("[hidden]") === null) back.focus();
    };
  }, []);

  useEffect(() => {
    heading.current?.focus();
  }, [day]);

  useEffect(() => {
    if (pick !== null) resultLine.current?.focus();
  }, [pick]);

  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", down);
    return () => window.removeEventListener("keydown", down);
  }, [onClose]);

  const next = useCallback(() => {
    setDay((d) => d + 1);
    setPick(null);
  }, []);

  const answer = (key: Answer) => {
    if (picks.current.length !== day) return; // one pick a day, whatever is pressed twice
    setPick(key);
    picks.current.push(key);
    if (day === DAYS.length - 1) onFinish?.(picks.current);
  };

  const lines = dayLines(day);
  const result = lines !== null && pick !== null ? judge(day, pick) : null;

  return (
    <div className={inline ? "four-days four-days-inline" : "four-days"} role="dialog" tabIndex={-1} aria-labelledby="four-days-title" data-testid="four-days">
      <h2 id="four-days-title" className="four-days-title">
        {W.title}
      </h2>
      {lines !== null ? (
        <>
          <h3 ref={heading} tabIndex={-1} data-testid="four-days-day">
            {lines.heading}
          </h3>
          <p>{lines.lastWeek}</p>
          <p>{lines.today}</p>
          <p className="four-days-shout">{lines.shout}</p>
          <p>{lines.ledger}</p>
          <p className="four-days-question">{lines.question}</p>
          <div className="four-days-answers" role="group" aria-label={lines.question}>
            {lines.answers.map((a) => (
              <button
                key={a.key}
                type="button"
                className="knock-button"
                aria-pressed={pick === a.key}
                disabled={pick !== null}
                onClick={() => answer(a.key)}
              >
                {a.label}
              </button>
            ))}
          </div>
          <p ref={resultLine} tabIndex={-1} className="four-days-result" role="status" data-testid="four-days-result">
            {result !== null ? result.line : ""}
            {result !== null && result.answer !== null ? (
              <>
                <br />
                {result.answer}
              </>
            ) : null}
          </p>
          {result !== null ? (
            <button type="button" className="knock-button" onClick={next}>
              {lines.next}
            </button>
          ) : null}
        </>
      ) : (
        <>
          <h3 ref={heading} tabIndex={-1} data-testid="four-days-day">
            {W.toLessons}
          </h3>
          <ul className="four-days-lessons" data-testid="four-days-lessons">
            {W.lessons.map((l) => (
              <li key={l}>{l}</li>
            ))}
          </ul>
        </>
      )}
      {note}
      <button type="button" className="knock-button four-days-back" onClick={onClose}>
        {back}
      </button>
    </div>
  );
}
