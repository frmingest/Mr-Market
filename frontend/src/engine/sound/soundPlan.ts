// What can be heard, as data and rules (S315 plan decision 2). Pure: no audio here. The list of sounds is closed: none
// is for a price, a mood, a tower's look, a wrong answer, a loss, coming back or following a company (S315-AC4).
// Made by code, no files. Source: Aladdin frontend/src/lib/fortressSound.ts and frontend/src/game3d/soundPlan.ts at
// 7ced1af (noise bed, fast attack and decay, the page turn's band sweep, the M key).
import { ignoreKeyDown, type KeyDownFacts } from "../move/input";

export const SOUNDS = ["wind", "stepGrass", "stepPath", "land", "knock", "page"] as const;
export type Sound = (typeof SOUNDS)[number];
/** A short sound for one thing the screen shows. The wind is not one of them: it is a bed that lasts. */
export type Cue = Exclude<Sound, "wind">;
export const CUES: readonly Cue[] = SOUNDS.filter((s): s is Cue => s !== "wind");

/** The loudest the whole game gets, as a share of full level (S315-AC7). */
export const MASTER_LIMIT = 0.25;
export const MAX_VOICES = 4;
/** How long turning off, or a hidden page, takes to fall silent; the spec allows 0.25 s. */
export const FADE_S = 0.2;

export interface Recipe {
  readonly source: "noise" | "tone";
  /** Noise: the filter. A tone needs none. */
  readonly filter?: { readonly type: "lowpass" | "bandpass"; readonly q: number };
  /** Hz at the start and at the end: the filter's for noise, the pitch for a tone. */
  readonly from: number;
  readonly to: number;
  /** Peak gain. */
  readonly level: number;
  /** Seconds. */
  readonly attack: number;
  readonly length: number;
  /** A second strike this many seconds later, inside the same voice; 0 for none. */
  readonly again: number;
}

/** The same soft level always. */
export const WIND = { type: "lowpass", hz: 420, level: 0.03 } as const;

export const RECIPES: Readonly<Record<Cue, Recipe>> = {
  stepGrass: { source: "noise", filter: { type: "lowpass", q: 0.7 }, from: 1400, to: 500, level: 0.05, attack: 0.008, length: 0.1, again: 0 },
  stepPath: { source: "noise", filter: { type: "bandpass", q: 0.9 }, from: 2400, to: 1600, level: 0.055, attack: 0.002, length: 0.07, again: 0 },
  land: { source: "tone", from: 110, to: 45, level: 0.055, attack: 0.005, length: 0.25, again: 0 },
  knock: { source: "tone", from: 210, to: 140, level: 0.055, attack: 0.003, length: 0.12, again: 0.17 },
  page: { source: "noise", filter: { type: "bandpass", q: 1.2 }, from: 2200, to: 5200, level: 0.04, attack: 0.02, length: 0.22, again: 0 },
};

/** The first voice that has ended by `now`, or -1: a fifth cue is dropped, not queued (S315-AC10). */
export function freeVoice(ends: ArrayLike<number>, now: number): number {
  for (let i = 0; i < ends.length; i += 1) if (ends[i] <= now) return i;
  return -1;
}

/** The one limit on everything together, as a WaveShaper curve over -1 to 1: straight through, flat at the limit. */
export function limiterCurve(points = 2049): Float32Array {
  const curve = new Float32Array(points);
  for (let i = 0; i < points; i += 1) {
    const x = (i / (points - 1)) * 2 - 1;
    curve[i] = Math.max(-MASTER_LIMIT, Math.min(MASTER_LIMIT, x));
  }
  return curve;
}

/** What the M key's rule reads off a key-down event; a KeyboardEvent fits. */
export interface SoundKeyFacts extends KeyDownFacts {
  readonly code?: string;
  readonly key?: string;
  readonly repeat?: boolean;
}

/** M turns sound on and off (S315-AC2): not while he types, holds Ctrl, Alt or command, or when the key repeats. */
export function isSoundKey(e: SoundKeyFacts): boolean {
  if (e.repeat || ignoreKeyDown(e)) return false;
  return e.code === "KeyM" || e.key === "m" || e.key === "M";
}
