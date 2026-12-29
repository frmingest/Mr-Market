// The speed check's list and its one line of text (S312-AC10, AC8). Pure display text: the numbers come counted from
// engine/perf/speedCheck.ts. An unknown number shows "?", never 0.
import type { SpeedResult } from "../engine/perf/speedCheck";
import { speedWords } from "../data/words/speed";

export interface SpeedRow {
  key: keyof typeof speedWords.rows;
  label: string;
  value: string;
}

const BYTES_PER_MB = 1_000_000;

function text(n: number | null, digits: number): string {
  return n === null || !Number.isFinite(n) ? speedWords.unknown : n.toFixed(digits);
}

export function speedRows(r: SpeedResult): SpeedRow[] {
  const value: Record<SpeedRow["key"], string> = {
    average: text(r.averageFps, 1),
    slow5: text(r.slow5Ms, 1),
    longest: text(r.longestMs, 1),
    changes: text(r.levelChanges, 0),
    sharpness: text(r.sharpness, 2),
    draws: text(r.draws, 0),
    triangles: text(r.triangles, 0),
    fullPicture: text(r.fullPictureS, 1),
    fetched: text(r.bytes === null ? null : r.bytes / BYTES_PER_MB, 2),
    screen: `${r.screen.width} x ${r.screen.height}`,
  };
  return (Object.keys(speedWords.rows) as SpeedRow["key"][]).map((key) => ({ key, label: speedWords.rows[key], value: value[key] }));
}

/** The same list as one line, for the performance table. */
export function speedLine(r: SpeedResult): string {
  const parts = speedRows(r).map((row) => `${row.label}: ${row.value}`);
  if (r.viewStill) parts.push(speedWords.viewStill);
  return `${speedWords.start}. ${parts.join("; ")}`;
}

export type CopyAnswer = "copied" | "by hand";
/** Puts the text on the clipboard; "by hand" when there is no clipboard, or it refuses or throws. Call it straight from the press. */
export function copyLine(clipboard: Pick<Clipboard, "writeText"> | undefined, line: string): Promise<CopyAnswer> {
  if (!clipboard || typeof clipboard.writeText !== "function") return Promise.resolve("by hand");
  try {
    return clipboard.writeText(line).then(
      () => "copied",
      () => "by hand",
    );
  } catch {
    return Promise.resolve("by hand");
  }
}
