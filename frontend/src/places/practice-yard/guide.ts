// The newcomer's guide line (S201-AC17, AC26; plan decisions 1 to 3). Pure, no React, no three, no storage.
// `observe` learns from the walk which steps are done; `nextStep` picks the one line to show, or none.
// Nothing here counts, times or rewards: a step is done by walking, never by waiting (constitution rule 6).

export const STEPS = ["reach", "read", "findFog", "fog", "plain"] as const;
export type Step = (typeof STEPS)[number];

export interface GuideProgress {
  /** Steps done, in the order they were done; each at most once. */
  readonly done: readonly Step[];
  readonly skipped: boolean;
}

export const FRESH: GuideProgress = Object.freeze({ done: Object.freeze([]) as readonly Step[], skipped: false });

/** What the figure stands next to (within reach of a tower's edge, S313-AC6). */
export type Near = "none" | "clear" | "fog";

export interface Seen {
  readonly near: Near;
  /** What it stood next to at the last look; kept by the caller, never stored. */
  readonly wasNear: Near;
  readonly plainOpen: boolean;
}

export interface Town {
  readonly status: "loading" | "failed" | "empty" | "ready";
  readonly anyClear: boolean;
  readonly anyFog: boolean;
}

export const isStep = (v: unknown): v is Step => typeof v === "string" && (STEPS as readonly string[]).includes(v);

/** The next progress after one look at the yard; the same object when nothing changed. */
export function observe(progress: GuideProgress, seen: Seen): GuideProgress {
  if (progress.skipped) return progress;
  const learnt: Step[] = [];
  if (seen.near !== "none") learnt.push("reach");
  if (seen.wasNear === "clear" && seen.near !== "clear") learnt.push("read");
  if (seen.near === "fog") learnt.push("findFog");
  if (seen.wasNear === "fog" && seen.near !== "fog") learnt.push("fog");
  if (seen.plainOpen) learnt.push("plain");
  const fresh = learnt.filter((s) => !progress.done.includes(s));
  return fresh.length === 0 ? progress : { done: [...progress.done, ...fresh], skipped: progress.skipped };
}

/** The one line to show, or null (first match wins, plan decision 3). */
export function nextStep(progress: GuideProgress, town: Town, near: Near): Step | null {
  const done = (s: Step) => progress.done.includes(s);
  if (progress.skipped || done("plain") || town.status !== "ready") return null;
  if (near === "fog" && !done("fog")) return "fog";
  for (const s of STEPS) {
    if (done(s)) continue;
    if (s === "read" && !town.anyClear) continue;
    if ((s === "findFog" || s === "fog") && !town.anyFog) continue;
    return s;
  }
  return null;
}

/** The guide is over: skipped, or the Plain view was opened (S201-AC17, AC19). */
export const ended = (p: GuideProgress): boolean => p.skipped || p.done.includes("plain");

/** Skip: the guide goes for good; the steps done stay as they were (S201-AC19). */
export const skip = (p: GuideProgress): GuideProgress => (p.skipped ? p : { done: p.done, skipped: true });
