// Which clip the hero plays and at what pace (S303-AC2, S304-AC3; S303 plan decision 7, S304 plan decision 4).
// Pure: the caller passes the speed and the preference. Still: Idle, a named loop, or a still pose under reduced
// motion. Moving: Walking_A when slow (a part-tilted stick), Running_A at full speed (the 4 m/s walk reads as a jog;
// S306's 6 m/s run plays the same clip faster, pace 2.45).
// Moving plays its clip under reduced motion too: it follows the player's own input, not an ambient loop (3D rule 31).

export type HeroClipName = "Idle" | "Walking_A" | "Running_A";

export interface HeroClip {
  readonly clip: HeroClipName;
  /** False: hold the clip's first frame (a still pose). */
  readonly play: boolean;
  /** True only for the resting loop, which counts in the hook's active loops. */
  readonly loop: boolean;
}

/** Below this ground speed, in m/s, the hero is standing. */
export const STILL_BELOW = 0.2;
/** From this ground speed, in m/s, the hero runs (S304 plan decision 4). */
export const RUN_FROM = 1.4;
/** A running hero keeps running down to this speed, so a wobbling thumb near RUN_FROM does not flicker the clips. */
export const RUN_UNTIL = 1.2;

/**
 * Each moving clip's own ground speed in m/s: the planted foot's backward speed, the hero fitted to 1.6 m tall
 * (shown parts 2.251 model units, scale 0.7107). Measured once, 2026-12-11, from Rogue_Hooded.glb at 400 samples
 * per cycle: Walking_A 0.514 (left) and 0.559 (right) m/s; Running_A 2.452 and 2.453 m/s.
 */
export const CLIP_SPEED = Object.freeze({ Walking_A: 0.54, Running_A: 2.45 });
/** The pace a clip may play at, as a share of its own speed (S304-AC3). */
export const PACE_MIN = 0.5;
export const PACE_MAX = 2.5;

const REST: HeroClip = Object.freeze({ clip: "Idle", play: true, loop: true });
const STILL: HeroClip = Object.freeze({ clip: "Idle", play: false, loop: false });
const WALK: HeroClip = Object.freeze({ clip: "Walking_A", play: true, loop: false });
const RUN: HeroClip = Object.freeze({ clip: "Running_A", play: true, loop: false });

/**
 * `reduced` is the reduced-motion preference; unknown (undefined) counts as reduced, the safe side.
 * `current` is the clip playing now, if any: a run holds until RUN_UNTIL.
 */
export function heroClip(speed: number, reduced: boolean | undefined, current?: HeroClipName | null): HeroClip {
  if (!(speed >= STILL_BELOW)) return reduced === false ? REST : STILL;
  return speed >= (current === "Running_A" ? RUN_UNTIL : RUN_FROM) ? RUN : WALK;
}

/** A clip's time scale: ground speed over the clip's own speed, held in PACE_MIN to PACE_MAX. Idle plays at 1. */
export function heroPace(clip: HeroClipName, speed: number): number {
  if (clip === "Idle") return 1;
  const s = Number.isFinite(speed) && speed > 0 ? speed : 0;
  const pace = s / CLIP_SPEED[clip];
  return pace < PACE_MIN ? PACE_MIN : pace > PACE_MAX ? PACE_MAX : pace;
}
