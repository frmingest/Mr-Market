// Puts an shade of storm on the sky and the lights (S111-AC3, plan decision 7). At 0 each gets exactly today's value.
// The colours are made once: nothing is allocated in a frame.
import { Color, type DirectionalLight, type HemisphereLight } from "three";
import { colours } from "../engine/look/gameTokens";
import { LIGHT } from "./stormLook";

const clear = { sky: new Color(colours.sky), ground: new Color(colours.ground), sun: new Color(colours.sunWarm), dome: new Color(1, 1, 1) };
const storm = { sky: new Color(colours.stormSky), ground: new Color(colours.stormGround), sun: new Color(colours.stormSun), dome: new Color(colours.stormTint) };
const between = ([from, to]: readonly [number, number], shade: number): number => from + (to - from) * shade;

export function paintLight(shade: number, background: Color | null, hemi: HemisphereLight | null, sun: DirectionalLight | null): void {
  background?.copy(clear.sky).lerp(storm.sky, shade);
  if (hemi) {
    hemi.color.copy(clear.sky).lerp(storm.sky, shade);
    hemi.groundColor.copy(clear.ground).lerp(storm.ground, shade);
    hemi.intensity = between(LIGHT.hemi, shade);
  }
  if (sun) {
    sun.color.copy(clear.sun).lerp(storm.sun, shade);
    sun.intensity = between(LIGHT.sun, shade);
  }
}

/** The dome keeps its own colours in its corners; this tint multiplies them, white when clear. */
export function paintDome(shade: number, tint: Color): void {
  tint.copy(clear.dome).lerp(storm.dome, shade);
}
