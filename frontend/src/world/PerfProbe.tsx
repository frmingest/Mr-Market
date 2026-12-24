// Copies the 3D library's own counts into frameStats once a frame, and steps quality down and up (S301-AC12, S312-AC4).
// useFrame runs before the render, so `renderer.info` still holds the last frame's counts. A frame that drew nothing
// is not a frame: the first answer stays unknown ("?") until something was drawn.
import { useFrame } from "@react-three/fiber";
import { useMemo, useRef } from "react";
import { recordFrame } from "../engine/perf/frameStats";
import { noteFullPicture } from "../engine/perf/speedCheck";
import { initialQuality, judged, pauseQuality, qualityStep, type FrameCause } from "../engine/tier/quality";
import type { Tier } from "../engine/tier/tier";
import { shared } from "./hookBridge";

export function PerfProbe({ tier, onStep, onReady }: { tier: Tier; onStep: (step: number) => void; onReady: () => void }) {
  const told = useRef(false);
  const loaded = useRef(false);
  const cause = useMemo<FrameCause>(() => ({ drawnOnce: false, modelsLoading: true, resting: false, pictureLost: false }), []);
  useFrame(({ gl }, delta) => {
    const info = gl.info.render;
    shared.memory.geometries = gl.info.memory.geometries;
    shared.memory.textures = gl.info.memory.textures;
    if (info.calls > 0) {
      recordFrame(shared.frameStats, { draws: info.calls, triangles: info.triangles, frameMs: delta * 1000 });
      if (!told.current && shared.frameStats.last) {
        told.current = true;
        onReady();
      }
    }
    if (!loaded.current && shared.models.state() !== "loading") {
      loaded.current = true;
      shared.fullPictureMs = noteFullPicture(shared.fullPictureMs, shared.models.state(), performance.now());
    }
    // Kept in `shared` for the visit, so the Plain view and back keeps the step and what was learned (S312-AC4).
    const q = (shared.quality ??= initialQuality(tier, import.meta.env.MODE));
    if (!q.enabled) return;
    cause.drawnOnce = told.current;
    cause.modelsLoading = !loaded.current;
    cause.resting = shared.resting;
    cause.pictureLost = shared.pictureLost;
    const next = judged(cause) ? qualityStep(q, delta * 1000, performance.now()) : pauseQuality(q);
    shared.quality = next;
    if (next.step !== q.step) onStep(next.step);
  });
  return null;
}
