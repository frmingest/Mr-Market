// Runs the speed check inside the canvas (S312-AC10, AC8; plan decisions 8 and 9): puts the hero and the view at the start,
// walks the fixed path, and counts frames. Mounted only while a check runs. The buffers are made before the first frame.
import { useFrame, useThree } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import { rotateWish } from "../engine/move/input";
import { resetView } from "../engine/camera/view";
import { bytesFetched, CHECK_MS, logFrame, newFrameLog, speedRoute, summarise, type Round, type RouteStep, type SpeedResult } from "../engine/perf/speedCheck";
import type { TownSpots } from "../engine/place/townSpots";
import { putOnArrival, reducedMotion, screenAspect, shared } from "./hookBridge";

/** Every file entry the browser holds, the page itself included. */
function fetched(): number | null {
  if (typeof performance.getEntriesByType !== "function") return null;
  return bytesFetched([...performance.getEntriesByType("navigation"), ...performance.getEntriesByType("resource")] as PerformanceResourceTiming[]);
}

/** `onEnd` gets the result, or null when the check was stopped (a touch, a key, a hidden page or a lost picture). */
export function SpeedRunner({ start, round, onEnd }: { /** The town's arrival spot, where the path begins. */ start: TownSpots["arrival"]; /** The place's own path. */ round: Round; onEnd: (result: SpeedResult | null) => void }) {
  const gl = useThree((s) => s.gl);
  const log = useMemo(newFrameLog, []);
  const route = useMemo<RouteStep>(() => ({ x: 0, z: 0, yaw: 0 }), []);
  // Reduced or unknown motion keeps the view still.
  const still = useMemo(() => reducedMotion() !== false, []);
  const run = useRef({ startMs: Number.NaN, lastMs: 0, step: 0, changes: 0, draws: 0, triangles: 0, done: false });

  useEffect(() => {
    const r = run.current;
    Object.assign(r, { startMs: Number.NaN, changes: 0, draws: 0, triangles: 0, done: false });
    log.count = 0;
    putOnArrival(start);
    resetView(shared.view, screenAspect());
    const stop = () => {
      if (r.done) return;
      r.done = true;
      onEnd(null);
    };
    // A press on the check's own button is left to its click, or the click would start a new check.
    const onButton = (e: Event) => e.target instanceof Element && e.target.closest("[data-speed-button]") !== null;
    const touched = (e: Event) => {
      if (!onButton(e)) stop();
    };
    const pressed = (e: KeyboardEvent) => {
      if (!(onButton(e) && (e.key === "Enter" || e.key === " "))) stop();
    };
    const hidden = () => {
      if (document.visibilityState === "hidden") stop();
    };
    window.addEventListener("pointerdown", touched);
    window.addEventListener("keydown", pressed);
    document.addEventListener("visibilitychange", hidden);
    gl.domElement.addEventListener("webglcontextlost", stop);
    if (gl.getContext().isContextLost()) stop(); // already lost: no event will come
    return () => {
      r.done = true;
      shared.stick.x = 0;
      shared.stick.z = 0;
      window.removeEventListener("pointerdown", touched);
      window.removeEventListener("keydown", pressed);
      document.removeEventListener("visibilitychange", hidden);
      gl.domElement.removeEventListener("webglcontextlost", stop);
    };
  }, [gl, log, start, onEnd]);

  useFrame(() => {
    const r = run.current;
    if (r.done) return;
    const now = performance.now();
    const step = shared.quality?.step ?? 0;
    if (Number.isNaN(r.startMs)) {
      r.startMs = now;
      r.step = step;
    } else {
      logFrame(log, now - r.lastMs);
      r.draws = Math.max(r.draws, gl.info.render.calls);
      r.triangles = Math.max(r.triangles, gl.info.render.triangles);
    }
    r.lastMs = now;
    if (step !== r.step) {
      r.step = step;
      r.changes += 1;
    }
    const t = now - r.startMs;
    speedRoute(t, still, route, round);
    // The view keeps its yaw in (-pi, pi].
    shared.view.yaw = route.yaw > Math.PI ? route.yaw - 2 * Math.PI : route.yaw;
    // The Walker turns the stick by the view, so the ground direction is turned back first: the path stays the same.
    rotateWish(route, -route.yaw);
    shared.stick.x = route.x;
    shared.stick.z = route.z;
    if (t < CHECK_MS) return;
    r.done = true;
    const s = summarise(log);
    onEnd({
      averageFps: s?.averageFps ?? null,
      slow5Ms: s?.slow5Ms ?? null,
      longestMs: s?.longestMs ?? null,
      levelChanges: r.changes,
      sharpness: gl.getPixelRatio(),
      draws: r.draws || null,
      triangles: r.triangles || null,
      fullPictureS: typeof shared.fullPictureMs === "number" ? shared.fullPictureMs / 1000 : null,
      bytes: fetched(),
      screen: { width: window.innerWidth, height: window.innerHeight },
      viewStill: still,
    });
  });
  return null;
}
