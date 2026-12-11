// Which clip the hero plays (S303-AC2, plan decision 7). Pure: the caller passes the speed and the preference.
// Still: Idle, a named loop, or a still pose under reduced motion. Moving: Walking_A when slow (a part-tilted stick),
// Running_A at full speed (the 4 m/s walk reads as a jog). Moving plays its clip under reduced motion too: it follows
// the player's own input, not an ambient loop (3D standard rule 31).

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
/** From this ground speed, in m/s, the hero runs. */
export const RUN_FROM = 2.5;

const REST: HeroClip = Object.freeze({ clip: "Idle", play: true, loop: true });
const STILL: HeroClip = Object.freeze({ clip: "Idle", play: false, loop: false });
const WALK: HeroClip = Object.freeze({ clip: "Walking_A", play: true, loop: false });
const RUN: HeroClip = Object.freeze({ clip: "Running_A", play: true, loop: false });

/** `reduced` is the reduced-motion preference; unknown (undefined) counts as reduced, the safe side. */
export function heroClip(speed: number, reduced: boolean | undefined): HeroClip {
  if (!(speed >= STILL_BELOW)) return reduced === false ? REST : STILL;
  return speed >= RUN_FROM ? RUN : WALK;
}
