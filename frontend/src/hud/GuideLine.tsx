// The newcomer's guide line and its Skip button (S201-AC16, AC19, AC20, AC25; plan decisions 6 to 8, 11).
// The rules are pure (places/practice-yard/guide.ts). This file looks at the yard 10 times a second (TowerReason
// looks 4 times; at 4 a slow machine missed S201-AC18's 0.5 s now and then) and keeps the one browser key.
// What the figure stands next to comes from the world page (world/nearestTower's nearKind), as hud/ may not
// import world/. It binds no key: Skip is a native button, so no other key can skip.
// No transition: the line swaps in place for everyone, so reduced motion needs no second path.
import { useEffect, useRef, useState } from "react";
import { ended, nextStep, observe, skip, type GuideProgress, type Near, type Town } from "../places/practice-yard/guide";
import { loadGuide, saveGuide } from "../places/practice-yard/guideStore";
import { yardWords } from "../places/practice-yard/words";

const LINE_ID = "guide-line";

export function GuideLine({
  town,
  nearNow,
  plainOpen,
}: {
  town: Town;
  /** What the figure stands next to right now. */
  nearNow: () => Near;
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
    const id = window.setInterval(() => {
      const now = nearNow();
      const before = wasNear.current;
      wasNear.current = now;
      setNear(now);
      setProgress((p) => observe(p, { near: now, wasNear: before, plainOpen: false }));
    }, 100);
    return () => window.clearInterval(id);
  }, [over, plainOpen, town.status, nearNow]);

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
