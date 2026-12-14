// The newcomer's guide line and its Skip button (S201-AC16, AC19, AC20, AC25; plan decisions 6 to 8, 11).
// The rules are pure (places/practice-yard/guide.ts). This file hears from the frame loop when what the figure
// stands next to changes, and draws the new line in that same frame (S201-AC18's 0.5 s holds however slow the
// frames are; a 100 ms poll fell behind 2-frame-a-second software GL in nightly #255). It keeps the one browser key.
// What the figure stands next to comes from the world page (world/NearWatch), as hud/ may not import world/.
// It binds no key: Skip is a native button, so no other key can skip.
// No transition: the line swaps in place for everyone, so reduced motion needs no second path.
import { useEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { ended, nextStep, observe, skip, type GuideProgress, type Near, type Town } from "../places/practice-yard/guide";
import { loadGuide, saveGuide } from "../places/practice-yard/guideStore";
import { yardWords } from "../places/practice-yard/words";

const LINE_ID = "guide-line";

export function GuideLine({
  town,
  nearNow,
  watchNear,
  plainOpen,
}: {
  town: Town;
  /** What the figure stands next to right now. */
  nearNow: () => Near;
  /** Calls `listen` from the frame loop each time that changes; returns the call that stops it. */
  watchNear: (listen: (near: Near) => void) => () => void;
  plainOpen: boolean;
}) {
  const [progress, setProgress] = useState<GuideProgress>(() => loadGuide());
  const [near, setNear] = useState<Near>("none");
  const wasNear = useRef<Near>("none");
  const saved = useRef(progress);
  const box = useRef<HTMLDivElement>(null);

  // Write the one key only when a step is done or the guide is skipped (observe keeps the same object otherwise).
  useEffect(() => {
    if (progress === saved.current) return;
    saved.current = progress;
    saveGuide(progress);
  }, [progress]);

  // Opening the Plain view at any step ends the guide (S201-AC17).
  useEffect(() => {
    if (plainOpen) setProgress((p) => observe(p, { near: "none", wasNear: "none", plainOpen: true }));
  }, [plainOpen]);

  const over = ended(progress);
  useEffect(() => {
    if (over || plainOpen || town.status !== "ready") return;
    const look = (now: Near) => {
      const before = wasNear.current;
      wasNear.current = now;
      setNear(now);
      setProgress((p) => observe(p, { near: now, wasNear: before, plainOpen: false }));
    };
    look(nearNow());
    // A change comes in the middle of a frame: draw the line now, not after the next frame.
    return watchNear((now) => {
      if (now !== wasNear.current) flushSync(() => look(now));
    });
  }, [over, plainOpen, town.status, nearNow, watchNear]);

  if (plainOpen) return null;
  const step = nextStep(progress, town, near);
  const line = step === null ? null : yardWords.guide[step];
  return (
    // The box stays mounted when Skip goes, and takes the focus, so a keyboard player keeps their place.
    <div ref={box} tabIndex={-1} className={line ? "guide guide-on" : "guide"} data-testid="guide">
      <p id={LINE_ID} className="guide-line" role="status" aria-live="polite" data-testid="guide-line">
        {line ?? ""}
      </p>
      {line ? (
        <button
          type="button"
          className="guide-skip"
          aria-describedby={LINE_ID}
          data-testid="guide-skip"
          onClick={() => {
            box.current?.focus();
            setProgress(skip);
          }}
        >
          {yardWords.guide.skip}
        </button>
      ) : null}
    </div>
  );
}
