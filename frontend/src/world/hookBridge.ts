// What the yard shares between its parts: the figure's mover, the frame numbers and the loop count.
// Also the one place the test hook is installed from (S301-AC8). The hook module is a dynamic import
// written inline under the MODE check, so a production build drops it, and the name `__mm` with it.
import { newLoopCounter } from "../engine/motion/motion";
import { newMover } from "../engine/move/mover";
import { newFrameStats, readFrameStats } from "../engine/perf/frameStats";
import { yardPlan } from "../places/practice-yard/plan";

export const PLACE_ID = "practice-yard";

export function reducedMotion(): boolean | undefined {
  return typeof window.matchMedia === "function" ? window.matchMedia("(prefers-reduced-motion: reduce)").matches : undefined;
}

export const shared = {
  mover: newMover(yardPlan.spawn.x, yardPlan.spawn.z),
  /** The thumb stick's wish, written by hud/TouchStick, read by the Walker. */
  stick: { x: 0, z: 0 },
  frameStats: newFrameStats(),
  loops: newLoopCounter(reducedMotion),
};

/** A fresh visit to the yard: the figure at the spawn, no frame known yet. */
export function resetShared(): void {
  const m = shared.mover;
  m.x = yardPlan.spawn.x;
  m.z = yardPlan.spawn.z;
  m.heading = 0;
  m.accum = 0;
  shared.stick.x = 0;
  shared.stick.z = 0;
  shared.frameStats.reset();
}

export function installTestHook(): void {
  if (import.meta.env.MODE === "production") return;
  void import("../engine/testHook/testHook").then(({ buildHook, installHook }) => {
    if (Object.prototype.hasOwnProperty.call(window, "__mm")) return; // StrictMode runs effects twice
    installHook(
      window,
      buildHook({
        ready: () => readFrameStats(shared.frameStats).known,
        place: PLACE_ID,
        stats: () => {
          const r = readFrameStats(shared.frameStats);
          return r.known ? { draws: r.draws, triangles: r.triangles } : null;
        },
        position: () => ({ x: shared.mover.x, z: shared.mover.z }),
        activeLoops: () => shared.loops.count(),
      }),
    );
  });
}
