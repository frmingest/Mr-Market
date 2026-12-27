// The speed check's rules (S312-AC10, AC8; plan decision 8). Pure: times in, a path and numbers out. The same path every
// time, so two runs compare. It never judges: it only counts.

export const CHECK_MS = 30_000;

/** Where to walk now, on the ground (+x east, +z south, length 1), and how far the view has turned from its start. */
export interface RouteStep {
  x: number;
  z: number;
  yaw: number;
}

/** One round of a path: seconds and direction. It ends where it began, and whole rounds fill the check. */
export type Round = readonly { readonly s: number; readonly x: number; readonly z: number }[];

/** The yard's path: three rounds. */
export const ROUND: Round = [
  { s: 2, x: 0, z: -1 },
  { s: 1, x: -1, z: 0 },
  { s: 2, x: 1, z: 0 },
  { s: 1, x: -1, z: 0 },
  { s: 2, x: 0, z: 1 },
  { s: 1, x: -1, z: 0 },
  { s: 1, x: 1, z: 0 },
];
/** The courtyard's path (S319-AC14): two rounds, from the arrival south through the gate, 45 m down the village road. */
export const COURTYARD_ROUND: Round = [
  { s: 7.5, x: 0, z: 1 },
  { s: 7.5, x: 0, z: -1 },
];

/** Writes the step for `tMs` into `out`, so the frame loop allocates nothing. With `still` the view does not turn. */
export function speedRoute(tMs: number, still: boolean, out: RouteStep, round: Round = ROUND): RouteStep {
  const t = Math.min(Math.max(tMs, 0), CHECK_MS);
  out.x = 0;
  out.z = 0;
  out.yaw = still ? 0 : (t / CHECK_MS) * 2 * Math.PI;
  if (t >= CHECK_MS) return out;
  // Summed in place: the frame loop allocates nothing.
  let whole = 0;
  for (let i = 0; i < round.length; i++) whole += round[i]!.s;
  let left = (t / 1000) % whole;
  for (let i = 0; i < round.length; i++) {
    const leg = round[i]!;
    if (left < leg.s) {
      out.x = leg.x;
      out.z = leg.z;
      return out;
    }
    left -= leg.s;
  }
  return out;
}

/** Frame times, kept in one buffer made before the check starts: 240 a second is more than any phone draws. */
export interface FrameLog {
  readonly ms: Float32Array;
  count: number;
}
export function newFrameLog(): FrameLog {
  return { ms: new Float32Array((CHECK_MS / 1000) * 240), count: 0 };
}
export function logFrame(log: FrameLog, ms: number): void {
  if (!Number.isFinite(ms) || ms <= 0 || log.count >= log.ms.length) return;
  log.ms[log.count] = ms;
  log.count += 1;
}

export interface FrameSummary {
  averageFps: number;
  /** 95 of 100 frames were at least this quick. */
  slow5Ms: number;
  longestMs: number;
}
/** Null with no frame: unknown, never 0. The average is frames over the time they took. */
export function summarise(log: Readonly<FrameLog>): FrameSummary | null {
  if (log.count === 0) return null;
  const sorted = log.ms.slice(0, log.count).sort();
  const total = sorted.reduce((sum, ms) => sum + ms, 0);
  return {
    averageFps: (1000 * log.count) / total,
    slow5Ms: sorted[Math.ceil(0.95 * log.count) - 1]!,
    longestMs: sorted[log.count - 1]!,
  };
}

/** The browser keeps this many file entries unless told otherwise. A full list may miss some, so the sum is unknown. */
export const ENTRY_LIMIT = 250;

/** Bytes on the wire over the page and its files, or null when the browser leaves any of them out. A file from the cache is a real 0. */
export function bytesFetched(entries: readonly { transferSize?: number | undefined }[]): number | null {
  if (entries.length === 0 || entries.length >= ENTRY_LIMIT) return null;
  let sum = 0;
  for (const e of entries) {
    if (typeof e.transferSize !== "number" || !Number.isFinite(e.transferSize) || e.transferSize < 0) return null;
    sum += e.transferSize;
  }
  return sum;
}

/** When the first full picture came: null before it, "failed" for the visit once a model failed, else its time. The first answer stays. */
export type FullPicture = number | "failed" | null;
export function noteFullPicture(known: FullPicture, models: "loading" | "drawn" | "failed", nowMs: number): FullPicture {
  if (known !== null || models === "loading") return known;
  return models === "drawn" ? nowMs : "failed";
}

/** What one check found. Null is unknown and shows as "?". Developer numbers only: nothing here is about a holding. */
export interface SpeedResult {
  averageFps: number | null;
  slow5Ms: number | null;
  longestMs: number | null;
  levelChanges: number;
  sharpness: number | null;
  draws: number | null;
  triangles: number | null;
  fullPictureS: number | null;
  bytes: number | null;
  screen: { width: number; height: number };
  viewStill: boolean;
}
