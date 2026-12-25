// The owner's why as words: its day (or that there is none), then his two lines. One drawing for the tower card and the
// Plain view, so both say the same (S104-AC1, AC9), and that a look back is due (S108-AC2). His words are plain text here; markup in them does nothing.
import { whyWords } from "../data/words/why";
import type { CardWhy } from "./whyFormLogic";

export function WhyLines({ why }: { why: CardWhy }) {
  return (
    <>
      {/* First: with two long lines it would lie under the card's buttons. */}
      {why.lookBack !== undefined ? <p>{why.lookBack.line}</p> : null}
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
    </>
  );
}
