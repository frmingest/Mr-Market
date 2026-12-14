// Where the guide keeps its progress (S201-AC22, plan decision 5): one browser key, nothing sent anywhere.
// Bad, old or unreadable values start fresh. Blocked storage never throws: progress then lives in memory only.
import { FRESH, isStep, type GuideProgress } from "./guide";

export const GUIDE_KEY = "mm.guide";
const VERSION = 1;

/** The two calls the guide needs from browser storage. */
export interface GuideStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

const browserStorage = (): GuideStorage => window.localStorage;

/** A stored value as progress; anything not exactly version 1 with known, unrepeated steps is a fresh start. */
export function parseGuide(raw: string | null): GuideProgress {
  if (raw === null) return FRESH;
  let v: unknown;
  try {
    v = JSON.parse(raw);
  } catch {
    return FRESH;
  }
  if (typeof v !== "object" || v === null || Array.isArray(v)) return FRESH;
  const o = v as { v?: unknown; done?: unknown; skipped?: unknown };
  if (o.v !== VERSION || !Array.isArray(o.done) || typeof o.skipped !== "boolean") return FRESH;
  if (!o.done.every(isStep) || new Set(o.done).size !== o.done.length) return FRESH;
  return { done: o.done, skipped: o.skipped };
}

export function loadGuide(storage: () => GuideStorage = browserStorage): GuideProgress {
  try {
    return parseGuide(storage().getItem(GUIDE_KEY));
  } catch {
    return FRESH;
  }
}

/** Writes the one key. The caller writes only when `done` or `skipped` changed. */
export function saveGuide(progress: GuideProgress, storage: () => GuideStorage = browserStorage): void {
  try {
    storage().setItem(GUIDE_KEY, JSON.stringify({ v: VERSION, done: progress.done, skipped: progress.skipped }));
  } catch {
    // Blocked or full storage: keep going in memory, with no console error (S201-AC22).
  }
}
