// Mr Market's small movements (S316-AC5; plan decision 4): a look and seconds in, how far he is lifted, leaned and
// stretched out. Pure, no three. Under reduced motion, or when that wish is unknown, every number is zero.
import { loopsAllowed } from "../engine/motion/motion";
import type { CartLook } from "./cartLogic";
import { CART_POSES } from "./cartPoses";

/** Written in place, so a frame allocates nothing. */
export interface CrierMotion {
  /** Metres off his ground; only Giddy, on his cart, leaves it. */
  lift: number;
  /** Radians to the side, from the feet up. */
  lean: number;
  /** Extra height as a share of his own: a breath. */
  stretch: number;
  /** Metres what floats by him rises or falls. */
  float: number;
}

export const newCrierMotion = (): CrierMotion => ({ lift: 0, lean: 0, stretch: 0, float: 0 });

const BREATH = { share: 0.012, pace: 2.2 } as const;
const SWAY = { lean: 0.05, pace: 2.4 } as const;
const BOUNCE = { lift: 0.12, pace: 5 } as const;
const JUGGLE = { rise: 0.14, pace: 5 } as const;

/** True for a look where he stands to be seen: the four moods and Masked. */
export function heStands(look: CartLook | null): boolean {
  return look !== null && look !== "empty" && look !== "unreachable" && !CART_POSES[look].hidden;
}

export function crierMotion(look: CartLook | null, seconds: number, reduced: boolean | undefined, out: CrierMotion): CrierMotion {
  const moves = loopsAllowed(reduced) && heStands(look);
  out.stretch = moves ? BREATH.share * Math.sin(seconds * BREATH.pace) : 0;
  out.lean = moves && look === "cheery" ? SWAY.lean * Math.sin(seconds * SWAY.pace) : 0;
  out.lift = moves && look === "giddy" ? BOUNCE.lift * Math.abs(Math.sin(seconds * BOUNCE.pace)) : 0;
  out.float = moves && look === "giddy" ? JUGGLE.rise * Math.cos(seconds * JUGGLE.pace) : 0;
  return out;
}

/** The movement as a 4 by 4 matrix, column by column, written into `out`. He leans by a slide that grows with height,
 * so what stands on the ground stays where it is. */
export function crierMatrix({ lift, lean, stretch }: CrierMotion, out: number[]): number[] {
  out[0] = out[10] = out[15] = 1;
  out[4] = Math.tan(lean);
  out[5] = 1 + stretch;
  out[13] = lift;
  return out;
}
export const newCrierMatrix = (): number[] => new Array<number>(16).fill(0);
