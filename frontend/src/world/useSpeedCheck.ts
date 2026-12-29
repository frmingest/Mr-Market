// The speed check's state for the page (S312-AC10): idle, running, stopped, or what the last one found. The callbacks are
// stable, so the runner in the canvas never starts over by a redraw of the page.
import { useCallback, useEffect, useState } from "react";
import type { SpeedResult } from "../engine/perf/speedCheck";
import { useDevView } from "../hud/DevOverlay";
import type { SpeedState } from "../hud/SpeedCheck";

export type SpeedCheckState = {
  /** The developer view is open. */
  dev: boolean;
  /** The button shows: the developer view is open over the yard, with nothing in front of it. */
  offered: boolean;
  speed: SpeedState;
  start: () => void;
  stop: () => void;
  end: (r: SpeedResult | null) => void;
};

/** `plain`: the Plain view stands in for the yard. `away`: the hero is on a company's land, or on his way: the path is the yard's.
 * `form`: a form or a panel is open, which also keeps the developer view's key for typing. */
export function useSpeedCheck({ plain, away, form }: { plain: boolean; away: boolean; form: boolean }): SpeedCheckState {
  const dev = useDevView(form);
  const covered = plain || away || form;
  const [speed, setSpeed] = useState<SpeedState>("idle");
  const start = useCallback(() => setSpeed("running"), []);
  const stop = useCallback(() => setSpeed("stopped"), []);
  const end = useCallback((r: SpeedResult | null) => setSpeed(r ?? "stopped"), []);
  // The Plain view takes the canvas away, a land has another floor, and a form covers the yard: each ends the check.
  useEffect(() => {
    if (covered) setSpeed((s) => (s === "running" ? "stopped" : s));
  }, [covered]);
  return { dev, offered: dev && !covered, speed, start, stop, end };
}
