// The speed check's state for the page (S312-AC7): idle, running, stopped, or what the last one found. The callbacks are
// stable, so the runner in the canvas never starts over by a redraw of the page.
import { useCallback, useEffect, useState } from "react";
import type { SpeedResult } from "../engine/perf/speedCheck";
import { useDevView } from "../hud/DevOverlay";
import type { SpeedState } from "../hud/SpeedCheck";

/** `plain`: the Plain view stands in for the yard. `form`: a form is open, which also keeps the developer view's key for typing. */
export function useSpeedCheck(plain: boolean, form: boolean): { dev: boolean; speed: SpeedState; start: () => void; stop: () => void; end: (r: SpeedResult | null) => void } {
  const dev = useDevView(form);
  const covered = plain || form;
  const [speed, setSpeed] = useState<SpeedState>("idle");
  const start = useCallback(() => setSpeed("running"), []);
  const stop = useCallback(() => setSpeed("stopped"), []);
  const end = useCallback((r: SpeedResult | null) => setSpeed(r ?? "stopped"), []);
  // The Plain view takes the canvas away, and a form covers the yard: both end the check, however they were opened.
  useEffect(() => {
    if (covered) setSpeed((s) => (s === "running" ? "stopped" : s));
  }, [covered]);
  return { dev, speed, start, stop, end };
}
