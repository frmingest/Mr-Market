// The raven's line and the returns record's, drawn once for the tower card and the Plain view (S112-AC2, AC6). It
// only draws what world/markLines.ts wrote. The rest sits closed behind its question.
import { marksWords } from "../data/words/marks";
import "./marks.css";

/** One tower's lines. `head` is the record's line, `reason` why it is not known, `details` what the question opens. */
export interface MarkText {
  readonly raven: string | null;
  readonly head: string;
  readonly reason: string | null;
  readonly details: readonly string[] | null;
}

export function MarkLines({ text, of }: { text: MarkText; /** The company's name, where each tower has its own question. */ of?: string }) {
  return (
    <>
      {text.raven !== null ? <p data-testid="mark-raven">{text.raven}</p> : null}
      <p data-testid="mark-record">
        {text.head}
        {text.reason !== null ? <span className="mark-reason">{text.reason}</span> : null}
      </p>
      {text.details !== null ? (
        // Opened in the card, it is scrolled up clear of the name at its head and the buttons at its foot (S112-AC13).
        <details className="mark-how" onToggle={(e) => e.currentTarget.open && e.currentTarget.scrollIntoView({ block: "nearest" })}>
          <summary aria-label={of === undefined ? undefined : marksWords.howOf.replace("{name}", () => of)}>{marksWords.how}</summary>
          {text.details.map((line) => (
            <p key={line}>{line}</p>
          ))}
        </details>
      ) : null}
    </>
  );
}
