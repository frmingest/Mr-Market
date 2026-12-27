// The four lights of the day (S318-AC1 to AC4, AC7; plan decisions 1, 2, 6 and 7). Pure, no three and no clock: minutes
// since midnight go in, a light comes out. Four chosen pictures, not the sun's true path. The light shows no fact.
import type { ColourToken } from "../engine/look/gameTokens";
import { SUN } from "./skyLook";

export type LightName = "morning" | "day" | "evening" | "night";
export type LightColour = "sky" | "ground" | "sun" | "top" | "low";

/** One light: the soft light from above and below, the sun or moon, the dome overhead and at the horizon. */
export interface LightRow extends Readonly<Record<LightColour, ColourToken>> {
  readonly hemi: number;
  readonly power: number;
  /** Where the sun or moon stands: a direction, so it holds for a place of any size. */
  readonly at: readonly [x: number, y: number, z: number];
  /** How strongly the towers' windows glow. */
  readonly glow: number;
}

/** `day` is the yard as it was before S318. */
export const LIGHTS: Readonly<Record<LightName, LightRow>> = {
  morning: { sky: "morningSky", ground: "morningGround", sun: "morningSun", top: "morningTop", low: "morningLow", hemi: 1.1, power: 1.6, at: [13, 7, 9], glow: 0 },
  day: { sky: "sky", ground: "ground", sun: "sunWarm", top: "skyTop", low: "skyHorizon", hemi: 0.9, power: SUN.intensity, at: [8, 14, 6], glow: 0 },
  evening: { sky: "eveningSky", ground: "eveningGround", sun: "eveningSun", top: "eveningTop", low: "eveningLow", hemi: 0.9, power: 2, at: [-13, 7, 9], glow: 0.75 },
  // The moon stands low in the south-west: it lights the walls he looks at more than the ground, so a dark wall still shows.
  night: { sky: "nightSky", ground: "nightGround", sun: "nightMoon", top: "nightTop", low: "nightLow", hemi: 1.1, power: 2, at: [-9, 8, 11], glow: 1 },
};

export const MINUTES = 1440;
/** Each light's first minute, and how long before it the change begins. */
const STARTS: ReadonlyArray<readonly [LightName, number]> = [["morning", 360], ["day", 480], ["evening", 1080], ["night", 1260]];
const CHANGE = 30;

/** The light at one minute: the way from one row's colours to the next's, and the numbers already mixed. */
export interface Light {
  readonly from: LightName;
  readonly to: LightName;
  /** 0 is all `from`. */
  readonly mix: number;
  readonly hemi: number;
  readonly power: number;
  readonly at: LightRow["at"];
  readonly glow: number;
}

const between = (a: number, b: number, mix: number): number => a + (b - a) * mix;

function mixed(from: LightName, to: LightName, mix: number): Light {
  const [a, b] = [LIGHTS[from], LIGHTS[to]];
  const light = { from, to, mix, hemi: between(a.hemi, b.hemi, mix), glow: between(a.glow, b.glow, mix) };
  if (Math.sign(a.at[0]) === Math.sign(b.at[0])) {
    const at = [0, 1, 2].map((i) => between(a.at[i]!, b.at[i]!, mix)) as unknown as LightRow["at"];
    return { ...light, power: between(a.power, b.power, mix), at };
  }
  // The sun changes side: it sinks to almost nothing, stands on the other side, and rises. No shadow sweeps the yard.
  const least = Math.min(a.power, b.power) / 10;
  return mix < 0.5 ? { ...light, power: between(a.power, least, mix * 2), at: a.at } : { ...light, power: between(least, b.power, mix * 2 - 1), at: b.at };
}

export const DAY: Light = mixed("day", "day", 0);

/** The light at a whole minute of his day, 0 to 1,439. Anything else is a clock that cannot be read, and gives day. */
export function lightAt(minutes: number): Light {
  if (!Number.isInteger(minutes) || minutes < 0 || minutes >= MINUTES) return DAY;
  const next = STARTS.findIndex(([, start]) => minutes < start);
  const now = STARTS.at(next < 0 ? -1 : next - 1)![0]; // before the first start it is still last night
  const [soon, start] = STARTS[next] ?? [now, MINUTES + CHANGE];
  const into = minutes - (start - CHANGE);
  return into > 0 ? mixed(now, soon, into / CHANGE) : mixed(now, now, 0);
}
