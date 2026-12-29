// Puts the light of the hour, and a shade of storm on it, on the sky and the lights (S111-AC3; S318-AC2, AC6, plan
// decisions 4 and 5). A storm is a share of the light, channel by channel, taken from the day's clear and storm colours: by
// day that is exactly today's storm, and at night it is darker than the night. The colours are made once: nothing is
// allocated in a frame.
import { type BufferGeometry, Color, type DirectionalLight, type HemisphereLight } from "three";
import { colours } from "../engine/look/gameTokens";
import { type Light, type LightColour, LIGHTS, type LightName } from "./dayLight";
import { SKY, skyShade } from "./skyLook";
import { LIGHT } from "./stormLook";

type Paints = Readonly<Record<LightColour, Color>>;
const paints = (n: LightName): Paints => {
  const row = LIGHTS[n];
  const c = (k: LightColour) => new Color(colours[row[k]]);
  return { sky: c("sky"), ground: c("ground"), sun: c("sun"), top: c("top"), low: c("low") };
};
const ROWS: Readonly<Record<LightName, Paints>> = { morning: paints("morning"), day: paints("day"), evening: paints("evening"), night: paints("night") };

const share = (storm: string, clear: Color): Color => {
  const s = new Color(storm);
  return s.setRGB(s.r / clear.r, s.g / clear.g, s.b / clear.b);
};
const STORM = { sky: share(colours.stormSky, ROWS.day.sky), ground: share(colours.stormGround, ROWS.day.ground), sun: share(colours.stormSun, ROWS.day.sun), dome: new Color(colours.stormTint) };
const WHITE = new Color(1, 1, 1);
const tint = new Color();

/** One of the light's colours, clear: from one row to the next. */
const clear = (out: Color, light: Light, k: LightColour): Color => out.copy(ROWS[light.from][k]).lerp(ROWS[light.to][k], light.mix);
/** The same with a shade of storm on it. */
const stormy = (out: Color, light: Light, k: "sky" | "ground" | "sun", shade: number): Color => clear(out, light, k).multiply(tint.copy(WHITE).lerp(STORM[k], shade));
/** A strength in a shade of storm, from the day's own two. */
const weaker = (clearly: number, [from, to]: readonly [number, number], shade: number): number => clearly * (1 + (to / from - 1) * shade);

export function paintLight(light: Light, shade: number, background: Color | null, hemi: HemisphereLight | null, sun: DirectionalLight | null): void {
  if (background) stormy(background, light, "sky", shade);
  if (hemi) {
    stormy(hemi.color, light, "sky", shade);
    stormy(hemi.groundColor, light, "ground", shade);
    hemi.intensity = weaker(light.hemi, LIGHT.hemi, shade);
  }
  if (sun) {
    stormy(sun.color, light, "sun", shade);
    sun.intensity = weaker(light.power, LIGHT.sun, shade);
    sun.position.set(light.at[0], light.at[1], light.at[2]);
  }
}

/** The dome keeps the light's own colours in its corners; this tint multiplies them, white when clear. */
export function paintDome(shade: number, out: Color): void {
  out.copy(WHITE).lerp(STORM.dome, shade);
}

const [low, high, corner] = [new Color(), new Color(), new Color()];
/** Paints the dome's corners for a light, pale at the horizon to deep overhead (S309-AC8): at most once a minute. */
export function paintCorners(light: Light, dome: BufferGeometry): void {
  const place = dome.getAttribute("position");
  const rgb = dome.getAttribute("color");
  clear(low, light, "low");
  clear(high, light, "top");
  for (let i = 0; i < place.count; i += 1) {
    corner.copy(low).lerp(high, skyShade(place.getY(i), SKY.radius));
    rgb.setXYZ(i, corner.r, corner.g, corner.b);
  }
  rgb.needsUpdate = true;
}
