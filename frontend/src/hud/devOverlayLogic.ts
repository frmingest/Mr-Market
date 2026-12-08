// The developer view's rules (S301-AC12): which key toggles, whether the address asks for it, and which lines show. Pure.
// The numbers come from frameStats (the 3D library's own counts); nothing here is computed beyond display text.
import { formatStat, type FrameStatsReading } from "../engine/perf/frameStats";
import { shellWords } from "../data/words/shell";
import type { KeyLike } from "./plainViewLogic";

/** The overlay reads the frame numbers four times a second. */
export const REFRESH_MS = 250;

const FIELDS = new Set(["INPUT", "TEXTAREA", "SELECT"]);
const OFF = new Set(["0", "off", "false", "no"]);

/** P toggles. Same rules as V: matched by its place on the board first, then by its character; a held key, a chord and a text field do not. */
export function isDevOverlayKey(e: KeyLike, targetTag: string | undefined): boolean {
  if (e.repeat || e.altKey || e.ctrlKey || e.metaKey) return false;
  if (typeof targetTag === "string" && FIELDS.has(targetTag.toUpperCase())) return false;
  if (typeof e.code === "string" && e.code.startsWith("Key")) return e.code === "KeyP";
  return e.key === "p" || e.key === "P";
}

/** `?debug` (with no value, or any value but an off word) starts the view open. */
export function debugRequested(search: string): boolean {
  const v = new URLSearchParams(search).get("debug");
  return v !== null && !OFF.has(v.toLowerCase());
}

export interface OverlayLine {
  key: "draws" | "triangles" | "fps";
  label: string;
  value: string;
}

/** Three lines, in this order. Unknown, and the Plain view (which draws no frame), show "?", never 0. */
export function overlayLines(reading: FrameStatsReading, plain: boolean): OverlayLine[] {
  const r: FrameStatsReading = plain ? { known: false } : reading;
  const o = shellWords.overlay;
  return [
    { key: "draws", label: o.draws, value: formatStat(r, "draws") },
    { key: "triangles", label: o.triangles, value: formatStat(r, "triangles") },
    { key: "fps", label: o.fps, value: formatStat(r, "fps") },
  ];
}
