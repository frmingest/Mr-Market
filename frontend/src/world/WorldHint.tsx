// The walk hint over the picture, with the view hint under it. The view hint steps aside while a plate shows, so the
// screen gains no words (S107-AC1).
import { shellWords } from "../data/words/shell";

export function WorldHint({ view }: { view: string | null }) {
  return (
    <p className="world-hint">
      {shellWords.walkHint}
      {view !== null ? (
        <>
          <br />
          {view}
        </>
      ) : null}
    </p>
  );
}
