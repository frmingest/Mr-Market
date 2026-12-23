// Auto-downshift (3d-world rule 7): our own pure function of frame times, no drei monitor.
// Down one step after 3 s averaging over 33 ms; up one only after 10 s averaging under 25 ms.
// It learns within a visit (S312-AC4): a step that was slow twice is not tried again, and when softness does not help
// (a 30 frames a second cap, a busy processor) it goes back to full and stays there.
import { lastStep, type Tier } from "./tier";

export const DOWN_AFTER_MS = 3000;
export const DOWN_OVER_MS = 33;
export const UP_AFTER_MS = 10_000;
export const UP_UNDER_MS = 25;
// A gap this long between frames means the tab was hidden or the page paused: the window starts again.
export const STALE_GAP_MS = 1000;

/** A step this many times slow in a visit is not tried again. */
export const SLOW_TIMES = 2;
/** Softness helped only if the lowest step's average is at most this share of the full step's. */
export const HELPED_SHARE = 0.9;

type Window = { startMs: number; sumMs: number; frames: number };

export type QualityState = {
  tier: Tier;
  /** 0 is full; higher is lower quality. */
  step: number;
  /** False in e2e builds: the step never moves. */
  enabled: boolean;
  lastMs: number;
  down: Window | null;
  up: Window | null;
  /** How many times each step was judged slow in this visit. */
  slowTimes: readonly number[];
  /** The full step's average when it was last judged slow; null before that. */
  sharpMs: number | null;
  /** True from a step down until the lowest step's first judged window: only then can it say if softness helped. */
  unproven: boolean;
  /** Softness did not help: the step stays at full for the rest of the visit. */
  held: boolean;
  /** The next frame's time is not judged (set by a pause). */
  skip: boolean;
};

// Headless and e2e runs never judge frame time (their frames are software-drawn and say nothing about a GPU).
export function qualityEnabled(mode: string): boolean {
  return mode !== "e2e";
}

export function initialQuality(tier: Tier, mode: string): QualityState {
  return {
    tier,
    step: 0,
    enabled: qualityEnabled(mode),
    lastMs: Number.NaN,
    down: null,
    up: null,
    slowTimes: Array.from({ length: lastStep(tier) + 1 }, () => 0),
    sharpMs: null,
    unproven: false,
    held: false,
    skip: false,
  };
}

/** What the page knows about a frame before its time is judged. */
export interface FrameCause {
  /** This canvas has drawn at least once; before that the browser is still building its shaders. */
  drawnOnce: boolean;
  /** Some models are still loading; drawn or failed is done. */
  modelsLoading: boolean;
  /** A phone at rest draws at half rate by design (S312-AC5). */
  resting: boolean;
  /** The browser dropped the 3D picture, so nothing is drawn (S312-AC6). */
  pictureLost: boolean;
}

/** Whether a frame's time says something about the step. */
export function judged(c: Readonly<FrameCause>): boolean {
  return c.drawnOnce && !c.modelsLoading && !c.resting && !c.pictureLost;
}

/** For frames that are not judged: both windows start again, and so does the next frame. */
export function pauseQuality(state: QualityState): QualityState {
  if (state.skip && !state.down && !state.up) return state;
  return { ...state, lastMs: Number.NaN, down: null, up: null, skip: true };
}

function add(w: Window | null, frameMs: number, nowMs: number): Window {
  return w ? { startMs: w.startMs, sumMs: w.sumMs + frameMs, frames: w.frames + 1 } : { startMs: nowMs, sumMs: frameMs, frames: 1 };
}

export function qualityStep(state: QualityState, frameMs: number, nowMs: number): QualityState {
  if (!state.enabled || state.held) return state;
  // Unknown, zero, negative or non-finite input says nothing: change nothing.
  if (!Number.isFinite(frameMs) || frameMs <= 0 || !Number.isFinite(nowMs)) return state;

  if (state.skip) return { ...state, skip: false };
  const stale = Number.isFinite(state.lastMs) && (nowMs - state.lastMs > STALE_GAP_MS || nowMs < state.lastMs);
  const down = add(stale ? null : state.down, frameMs, nowMs);
  const up = add(stale ? null : state.up, frameMs, nowMs);
  const base = { ...state, lastMs: nowMs };

  if (nowMs - down.startMs >= DOWN_AFTER_MS) {
    const averageMs = down.sumMs / down.frames;
    if (averageMs > DOWN_OVER_MS) {
      const slow = tooSlow(base, averageMs);
      if (slow) return slow;
    }
    // Judged: start a fresh 3 s window. The 10 s window keeps counting.
    const unproven = state.step === lastStep(state.tier) ? false : state.unproven;
    return judgeUp({ ...base, down: null, up, unproven }, nowMs);
  }
  return judgeUp({ ...base, down, up }, nowMs);
}

/** What a slow window changes, or null when the lowest step is slow but softness did help. */
function tooSlow(s: QualityState, averageMs: number): QualityState | null {
  if (s.step < lastStep(s.tier)) {
    const slowTimes = s.slowTimes.map((n, i) => (i === s.step ? n + 1 : n));
    const sharpMs = s.step === 0 ? averageMs : s.sharpMs;
    return { ...s, step: s.step + 1, down: null, up: null, slowTimes, sharpMs, unproven: true };
  }
  if (s.unproven && s.sharpMs !== null && averageMs > HELPED_SHARE * s.sharpMs) {
    return { ...s, step: 0, down: null, up: null, unproven: false, held: true };
  }
  return null;
}

function judgeUp(s: QualityState, nowMs: number): QualityState {
  const up = s.up;
  if (!up || nowMs - up.startMs < UP_AFTER_MS) return s;
  if (up.sumMs / up.frames < UP_UNDER_MS && s.step > 0 && (s.slowTimes[s.step - 1] ?? 0) < SLOW_TIMES) return { ...s, step: s.step - 1, down: null, up: null };
  return { ...s, up: null };
}
