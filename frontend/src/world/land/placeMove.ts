// Which place you are in, the yard or one company's land, and the step between them (S103-AC1, AC2, AC9; plan
// decision 2). A pure reducer, cut down from Aladdin's engine/places/areaMachine.ts. The page holds the timers.
//
// A move goes `fadingOut` (still where you were) → `loading` (the new place, in the dark) → `fadingIn` → `idle`.
// While it is under way a second press is ignored, so two never stack. `instant` is a cut and skips every phase;
// a cut goes through even mid-move, so the Plain view, which draws no scene to report `ready`, cannot stick: an
// instant `leave` always ends in the yard, also when the yard is what was loading. Esc or a tap skips both fades.
// Every move has a number: a timer or a `ready` that carries an older one is stale and changes nothing.
import { fadeMs, loopsAllowed } from "../../engine/motion/motion";

export const FADE_OUT_MS = 350;
export const FADE_IN_MS = 450;

export type MovePhase = "idle" | "fadingOut" | "loading" | "fadingIn";

export interface MoveState {
  /** The land you are on; null is the yard. */
  land: string | null;
  phase: MovePhase;
  /** The land you are fading out to; null while idle, in the dark, or on the way home. */
  next: string | null;
  /** The number of the latest move. */
  move: number;
  /** True after a land could not be shown; the next move clears it. */
  failed: boolean;
  /** True once this move's fade was skipped: its scene shows as soon as it has drawn. */
  skipped: boolean;
}

export type MoveAction =
  | { type: "enter"; land: string; instant?: boolean | undefined }
  | { type: "leave"; instant?: boolean | undefined }
  /** A fade's timer ran out. */
  | { type: "fadeDone"; move: number; phase: "fadingOut" | "fadingIn" }
  /** A scene has drawn. `land` says which one (null the yard), so the old scene's last frame is not the new one's. */
  | { type: "ready"; move: number; land?: string | null }
  /** Esc or a tap. */
  | { type: "skip" }
  /** The Plain view opened: a move under way ends where it was going. */
  | { type: "settle" }
  /** The land failed to draw (`fail`), or the answer failed or lost its company (`gone`). */
  | { type: "fail" | "gone"; instant?: boolean | undefined };

export const IN_THE_YARD: MoveState = { land: null, phase: "idle", next: null, move: 0, failed: false, skipped: false };

function begin(state: MoveState, target: string | null, instant: boolean): MoveState {
  const move = state.move + 1;
  if (instant) return { land: target, phase: "idle", next: null, move, failed: false, skipped: false };
  return { land: state.land, phase: "fadingOut", next: target, move, failed: false, skipped: false };
}

/** The fade that is running ends now. */
function endFade(state: MoveState): MoveState {
  if (state.phase === "fadingOut") {
    // Out of the yard the target is `next`; out of a land it is the yard.
    return { ...state, land: state.next, next: null, phase: "loading" };
  }
  if (state.phase === "fadingIn") return { ...state, phase: "idle", skipped: false };
  return state;
}

/** Skip what is left of the fade, out and in. In the dark only `ready` may show a scene, so the skip is remembered. */
function skip(state: MoveState): MoveState {
  if (state.phase === "fadingOut") return { ...endFade(state), skipped: true };
  if (state.phase === "loading") return state.skipped ? state : { ...state, skipped: true };
  return endFade(state);
}

/** The new scene has drawn: fade it in, or show it at once after a skip. */
function show(state: MoveState): MoveState {
  return { ...state, phase: state.skipped ? "idle" : "fadingIn", skipped: false };
}

/** An instant `leave` in the middle of a move. Already on the way home, it only ends that move and keeps its line. */
function cutHome(state: MoveState): MoveState {
  const settled = begin(state, null, true);
  return state.land === null && state.next === null ? { ...settled, failed: state.failed } : settled;
}

function cannotShow(state: MoveState, instant: boolean): MoveState {
  const onTheWay = state.phase === "fadingOut" && state.next !== null;
  if (state.land === null && !onTheWay) return state;
  // Still in the yard, it is drawn and can fade straight back in. From a land it must draw again first.
  const back: MovePhase = state.land === null ? "fadingIn" : "loading";
  return { land: null, phase: instant ? "idle" : back, next: null, move: state.move + 1, failed: true, skipped: false };
}

export function placeMove(state: MoveState, action: MoveAction): MoveState {
  const busy = state.phase !== "idle";
  switch (action.type) {
    case "enter": {
      const instant = action.instant === true;
      if (!action.land || state.land !== null || (busy && !instant)) return state;
      return begin(state, action.land, instant);
    }
    case "leave": {
      const instant = action.instant === true;
      if (busy) return instant ? cutHome(state) : state;
      return state.land === null ? state : begin(state, null, instant);
    }
    case "fadeDone":
      return action.move === state.move && action.phase === state.phase ? endFade(state) : state;
    case "skip":
      return skip(state);
    case "settle":
      if (!busy) return state;
      return { ...state, land: state.phase === "fadingOut" ? state.next : state.land, next: null, phase: "idle", skipped: false };
    case "ready":
      if (action.move !== state.move || state.phase !== "loading") return state;
      return action.land === undefined || action.land === state.land ? show(state) : state;
    case "fail":
    case "gone":
      return cannotShow(state, action.instant === true);
  }
}

/** The hero must not walk or act while this is true. */
export const isMoving = (state: MoveState): boolean => state.phase !== "idle";

/** Whether a move is a cut: under reduced motion, and when the preference is unknown. */
export const instantFor = (reducedMotion: boolean | undefined): boolean => !loopsAllowed(reducedMotion);

/** How long the running fade's timer is, or null when no fade runs. */
export function fadeTime(phase: MovePhase, reducedMotion: boolean | undefined): number | null {
  if (phase === "fadingOut") return fadeMs(reducedMotion, FADE_OUT_MS);
  if (phase === "fadingIn") return fadeMs(reducedMotion, FADE_IN_MS);
  return null;
}
