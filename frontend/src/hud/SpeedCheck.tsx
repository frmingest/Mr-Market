// The speed check on the screen (S312-AC10, AC8): one button beside the developer view, then the list and Copy. It only
// draws; the numbers and texts come from speedCheckLogic. A sibling of the overlay, which is hidden from screen readers.
import { useState } from "react";
import type { SpeedResult } from "../engine/perf/speedCheck";
import { speedWords } from "../data/words/speed";
import { copyLine, speedLine, speedRows, type CopyAnswer } from "./speedCheckLogic";
import "./hud.css";

export type SpeedState = "idle" | "running" | "stopped" | SpeedResult;

function Result({ result }: { result: SpeedResult }) {
  const [answer, setAnswer] = useState<CopyAnswer | null>(null);
  const line = speedLine(result);
  return (
    <>
      {/* Copy stands above the list, so a short screen shows it without a scroll. */}
      <button type="button" onClick={() => void copyLine(navigator.clipboard, line).then(setAnswer)}>
        {answer === "copied" ? speedWords.copied : speedWords.copy}
      </button>
      {answer === "by hand" ? (
        <p data-testid="speed-line">
          {speedWords.byHand} <span className="speed-line">{line}</span>
        </p>
      ) : null}
      <dl data-testid="speed-list">
        {speedRows(result).map((r) => (
          <div key={r.key} data-line={r.key}>
            <dt>{r.label}</dt> <dd>{r.value}</dd>
          </div>
        ))}
      </dl>
      {result.viewStill ? <p>{speedWords.viewStill}</p> : null}
    </>
  );
}

export function SpeedCheck({ state, onStart, onStop }: { state: SpeedState; onStart: () => void; onStop: () => void }) {
  const running = state === "running";
  const said = running ? speedWords.running : state === "stopped" ? speedWords.stopped : state === "idle" ? null : speedWords.done;
  return (
    <section className="speed-check" aria-label={speedWords.start} data-testid="speed-check">
      {/* One button for both, so the keyboard's place is kept. The runner leaves a press on it to this click. */}
      <button
        type="button"
        data-speed-button=""
        onClick={running ? onStop : onStart}
        // A held Enter clicks again and again, which would start and stop the check in turn.
        onKeyDown={(e) => {
          if (e.repeat && e.key === "Enter") e.preventDefault();
        }}
      >
        {running ? speedWords.stop : speedWords.start}
      </button>
      <p role="status">{said}</p>
      {typeof state === "object" ? <Result result={state} /> : null}
    </section>
  );
}
