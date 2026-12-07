// The developer view's numbers (S301-AC12). Pure: no three, no DOM.
// The canvas probe copies the 3D library's own counts here; nothing is computed beyond fps for display.
// Before the first good frame the answer is "unknown", shown as "?", never 0.

export interface FrameSample {
  draws: number;
  triangles: number;
  frameMs: number;
}
export type FrameStatsReading = { known: false } | { known: true; draws: number; triangles: number; fps: number };
export interface FrameStats {
  /** Last good sample, or null before the first one. */
  last: FrameSample | null;
  reset(): void;
}

const good = (n: number): boolean => Number.isFinite(n) && n >= 0;

export function newFrameStats(): FrameStats {
  const s: FrameStats = {
    last: null,
    reset() {
      s.last = null;
    },
  };
  return s;
}

/** Keeps a frame only if every number is real. A bad frame leaves the last good one in place. */
export function recordFrame(s: FrameStats, f: FrameSample): void {
  if (!good(f.draws) || !good(f.triangles) || !Number.isFinite(f.frameMs) || f.frameMs <= 0) return;
  s.last = { draws: f.draws, triangles: f.triangles, frameMs: f.frameMs };
}

/** A fresh copy, so a reader can never change the stored numbers. */
export function readFrameStats(s: FrameStats): FrameStatsReading {
  if (!s.last) return { known: false };
  return { known: true, draws: s.last.draws, triangles: s.last.triangles, fps: Math.round(1000 / s.last.frameMs) };
}

/** Display text for one line: "?" while unknown. */
export function formatStat(r: FrameStatsReading, key: "draws" | "triangles" | "fps"): string {
  return r.known ? String(r[key]) : "?";
}
