// Auto-downshift (3d-world rule 7): our own pure function of frame times, no drei monitor.
// Down one step after 3 s averaging over 33 ms; up one only after 10 s averaging under 25 ms.
import { lastStep, type Tier } from "./tier";

export const DOWN_AFTER_MS = 3000;
export const DOWN_OVER_MS = 33;
export const UP_AFTER_MS = 10_000;
export const UP_UNDER_MS = 25;
// A gap this long between frames means the tab was hidden or the page paused: the window starts again.
export const STALE_GAP_MS = 1000;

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
};

// Headless and e2e runs never judge frame time (their frames are software-drawn and say nothing about a GPU).
export function qualityEnabled(mode: string): boolean {
  return mode !== "e2e";
}

export function initialQuality(tier: Tier, mode: string): QualityState {
  return { tier, step: 0, enabled: qualityEnabled(mode), lastMs: Number.NaN, down: null, up: null };
}

function add(w: Window | null, frameMs: number, nowMs: number): Window {
  return w ? { startMs: w.startMs, sumMs: w.sumMs + frameMs, frames: w.frames + 1 } : { startMs: nowMs, sumMs: frameMs, frames: 1 };
}

export function qualityStep(state: QualityState, frameMs: number, nowMs: number): QualityState {
  if (!state.enabled) return state;
  // Unknown, zero, negative or non-finite input says nothing: change nothing.
  if (!Number.isFinite(frameMs) || frameMs <= 0 || !Number.isFinite(nowMs)) return state;

  const stale = Number.isFinite(state.lastMs) && (nowMs - state.lastMs > STALE_GAP_MS || nowMs < state.lastMs);
  const down = add(stale ? null : state.down, frameMs, nowMs);
  const up = add(stale ? null : state.up, frameMs, nowMs);
  const base = { ...state, lastMs: nowMs };

  if (nowMs - down.startMs >= DOWN_AFTER_MS) {
    if (down.sumMs / down.frames > DOWN_OVER_MS && state.step < lastStep(state.tier)) {
      return { ...base, step: state.step + 1, down: null, up: null };
    }
    // Judged: start a fresh 3 s window. The 10 s window keeps counting.
    return judgeUp({ ...base, down: null, up }, nowMs);
  }
  return judgeUp({ ...base, down, up }, nowMs);
}

function judgeUp(s: QualityState, nowMs: number): QualityState {
  const up = s.up;
  if (!up || nowMs - up.startMs < UP_AFTER_MS) return s;
  if (up.sumMs / up.frames < UP_UNDER_MS && s.step > 0) return { ...s, step: s.step - 1, down: null, up: null };
  return { ...s, up: null };
}
