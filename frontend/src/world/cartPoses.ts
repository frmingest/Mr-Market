// Mr Market's six looks as data (S101-AC1, AC2, AC29; plan decision 3). Pure, no three: the figure reads this table.
// Each look differs by shape (pose, stance, props), never by colour alone, so the six read apart in greyscale (AC21).
// Poses are still: nothing here moves (plan decision 5).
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
}

const pose = (p: CartPose): CartPose => Object.freeze({ ...p, props: Object.freeze([...p.props]) });

export const CART_POSES: Readonly<Record<MoodValue, CartPose>> = Object.freeze({
  gloomy: pose({ bodyLean: 0.5, headDown: 0.5, arms: "down", onCart: false, hidden: false, props: ["rainCloud"], scale: "worth" }),
  glum: pose({ bodyLean: 0.15, headDown: 0.6, arms: "pockets", onCart: false, hidden: false, props: [], scale: "worth" }),
  cheery: pose({ bodyLean: 0, headDown: -0.1, arms: "akimbo", onCart: false, hidden: false, props: ["whistleNote"], scale: "price" }),
  giddy: pose({ bodyLean: -0.1, headDown: -0.3, arms: "raised", onCart: true, hidden: false, props: ["jugglingBalls"], scale: "price" }),
  masked: pose({ bodyLean: 0, headDown: 0, arms: "folded", onCart: false, hidden: false, props: ["mask", "mistPan"], scale: "level" }),
  asleep: pose({ bodyLean: 0, headDown: 0, arms: "down", onCart: false, hidden: true, props: ["shutters", "backSoonBoard"], scale: "level" }),
});

/** The parts of a look that make its outline: two looks with the same key would share a silhouette. */
export function silhouetteKey(p: CartPose): string {
  return [p.hidden ? "hidden" : `lean${p.bodyLean}`, `head${p.headDown}`, p.arms, p.onCart ? "onCart" : "beside", [...p.props].sort().join("+")].join("|");
}
