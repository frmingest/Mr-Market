// The developer view (S301-AC12): draw calls, triangles and fps, in every build. P toggles; `?debug` starts it open.
// It only draws what devOverlayLogic returns, from the numbers `read` hands over (the frame stats), four times a second.
// It imports no three. It is never a fact and is not announced to a screen reader.
import { useEffect, useState } from "react";
import type { FrameStatsReading } from "../engine/perf/frameStats";
import { debugRequested, isDevOverlayKey, overlayLines, REFRESH_MS } from "./devOverlayLogic";
import "./hud.css";

export function DevOverlay({ read, plain }: { read: () => FrameStatsReading; plain: boolean }) {
  const [on, setOn] = useState(() => debugRequested(window.location.search));
  const [reading, setReading] = useState<FrameStatsReading>({ known: false });

  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      const tag = e.target instanceof Element ? e.target.tagName : undefined;
      if (isDevOverlayKey(e, tag)) setOn((v) => !v);
    };
    window.addEventListener("keydown", down);
    return () => window.removeEventListener("keydown", down);
  }, []);

  useEffect(() => {
    if (!on) return;
    setReading(read());
    const id = window.setInterval(() => setReading(read()), REFRESH_MS);
    return () => window.clearInterval(id);
  }, [on, read]);

  if (!on) return null;
  return (
    <div className="dev-overlay" data-testid="dev-overlay" aria-hidden="true">
      {overlayLines(reading, plain).map((l) => (
        <p key={l.key} data-line={l.key}>
          <span>{l.label}</span> <b>{l.value}</b>
        </p>
      ))}
    </div>
  );
}
