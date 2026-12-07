// The stick's pure part: where the knob sits for a finger, and the wish it gives (S301-AC2, 12 % dead zone).
// No DOM here. The component only draws what this returns.
import { stickToVector, type Vec2 } from "../engine/move/input";

/** Rim of the stick in pixels. The base is twice this: far over the 44 px minimum target. */
export const STICK_RADIUS = 48;
export const MIN_TARGET_PX = 44;

export interface StickRead {
  /** Knob offset in pixels, kept inside the rim. */
  knobX: number;
  knobY: number;
}

/** A finger at (dx, dy) from the stick's centre. Writes the wish into `out`; returns where to draw the knob. */
export function readStick(dx: number, dy: number, out: Vec2, radius: number = STICK_RADIUS): StickRead {
  stickToVector(dx, dy, radius, out);
  const len = Math.hypot(dx, dy);
  if (!(len > 0) || !Number.isFinite(len)) return { knobX: 0, knobY: 0 };
  const k = Math.min(1, radius / len);
  return { knobX: dx * k, knobY: dy * k };
}
