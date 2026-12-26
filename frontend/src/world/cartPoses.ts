// Mr Market's six looks as data (S101-AC1, AC2, AC29; plan decision 3). Pure, no three: the figure reads this table.
// Each look differs by shape (pose, stance, props), never by colour alone, so the six read apart in greyscale (AC21).
// This is the pose he holds; the small movement round it is crierMotion.ts (S316-AC5).
import type { MoodValue } from "../data/words/mood";

export type Arms = "down" | "pockets" | "raised" | "akimbo" | "folded";
export type Prop = "rainCloud" | "jugglingBalls" | "whistleNote" | "mask" | "mistPan" | "shutters" | "backSoonBoard";
/** Which pan of his hanging scale sits lower: worth or price, or level when nothing is weighed. */
export type ScaleTilt = "worth" | "price" | "level";

export interface CartPose {
  /** Forward lean of the body, radians: a slump is a large lean. */
  readonly bodyLean: number;
  /** Head pitch, radians: positive looks down. */
  readonly headDown: number;
  readonly arms: Arms;
  /** Giddy stands on the cart; everyone else stands beside it. */
  readonly onCart: boolean;
  /** Asleep: he is behind the shutters, not drawn standing. */
  readonly hidden: boolean;
  readonly props: readonly Prop[];
  readonly scale: ScaleTilt;
  /** How far the brows' outer ends hang, radians; 0 is level, which no mood is (S316-AC2, AC3). */
  readonly brow: number;
  /** How far the moustache's ends stand above its middle, metres: down for a low mood, up for a high one, 0 for none. */
  readonly moustache: number;
  /** How tall the eyes are, 1 for plain. */
  readonly eyes: number;
}

const pose = (p: CartPose): CartPose => Object.freeze({ ...p, props: Object.freeze([...p.props]) });

export const CART_POSES: Readonly<Record<MoodValue, CartPose>> = Object.freeze({
  gloomy: pose({ bodyLean: 0.5, headDown: 0.5, arms: "down", onCart: false, hidden: false, props: ["rainCloud"], scale: "worth", brow: 0.45, moustache: -0.2, eyes: 0.7 }),
  glum: pose({ bodyLean: 0.2, headDown: 0.85, arms: "pockets", onCart: false, hidden: false, props: [], scale: "worth", brow: 0.25, moustache: -0.14, eyes: 0.8 }),
  cheery: pose({ bodyLean: 0, headDown: -0.1, arms: "akimbo", onCart: false, hidden: false, props: ["whistleNote"], scale: "price", brow: 0.18, moustache: 0.07, eyes: 1.15 }),
  giddy: pose({ bodyLean: -0.1, headDown: -0.3, arms: "raised", onCart: true, hidden: false, props: ["jugglingBalls"], scale: "price", brow: 0.35, moustache: 0.12, eyes: 1.55 }),
  masked: pose({ bodyLean: 0, headDown: 0, arms: "folded", onCart: false, hidden: false, props: ["mask", "mistPan"], scale: "level", brow: 0, moustache: 0, eyes: 1 }),
  asleep: pose({ bodyLean: 0, headDown: 0, arms: "down", onCart: false, hidden: true, props: ["shutters", "backSoonBoard"], scale: "level", brow: 0, moustache: 0, eyes: 1 }),
});

/** The parts of a look that make its outline: two looks with the same key would share a silhouette. */
export function silhouetteKey(p: CartPose): string {
  return [p.hidden ? "hidden" : `lean${p.bodyLean}`, `head${p.headDown}`, p.arms, p.onCart ? "onCart" : "beside", [...p.props].sort().join("+")].join("|");
}
