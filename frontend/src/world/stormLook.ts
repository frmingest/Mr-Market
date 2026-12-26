// The storm's look as data (S111-AC3, plan decisions 7 and 8). Pure, no three. It reads no fact about a company or a day: every
// storm looks the same, whatever the fall. No cloud is drawn.
import { loopsAllowed } from "../engine/motion/motion";
import { SUN } from "./skyLook";

/** The sky and the light reach their storm in this long. */
export const EASE_SECONDS = 0.8;

/** The two lights' strength, clear and in a storm. Clear is Daylight's own. */
export const LIGHT = { hemi: [0.9, 0.8], sun: [SUN.intensity, 0.65] } as const;

/** The next shade of storm, 0 (today's sky) to 1. Under reduced motion, or an unknown wish, it jumps. */
export function easeStorm(shade: number, on: boolean, seconds: number, reduced: boolean | undefined): number {
  if (!loopsAllowed(reduced)) return on ? 1 : 0;
  if (!(seconds > 0)) return shade;
  const step = seconds / EASE_SECONDS;
  return on ? Math.min(1, shade + step) : Math.max(0, shade - step);
}

/** Steps one part's shade a frame at a time and paints it: each frame there is any storm, and once more at 0 when it has gone. */
export function stormShader(paint: (shade: number) => void) {
  let shade = 0;
  let painted = 0;
  return (storm: boolean, seconds: number, reduced: boolean | undefined): void => {
    shade = easeStorm(shade, storm, seconds, reduced);
    if (shade === 0 && painted === 0) return;
    painted = shade;
    paint(shade);
  };
}

/** Rain moves all the time, so reduced motion has none (S111-AC3). */
export const rainFalls = (storm: boolean, reduced: boolean | undefined): boolean => storm && loopsAllowed(reduced);

/** Metres, seen from the camera: `near` to `far` ahead. It falls `period` metres and starts again. */
export const RAIN = { streaks: 220, near: 3, far: 20, period: 10, bottom: -8, speed: 12, width: 0.025, length: 0.55, opacity: 0.6 } as const;

/** A whole-number hash to [0, 1): the same rain on every machine. */
function hash(i: number, salt: number): number {
  let h = (Math.imul(i | 0, 2246822519) ^ Math.imul(salt | 0, 668265263)) | 0;
  h = Math.imul(h ^ (h >>> 15), 2654435761);
  h ^= h >>> 13;
  return (h >>> 0) / 4294967296;
}

/** Where each streak starts: a wedge ahead of the camera as wide as the screen, then the same again one period up. */
export function rainStreaks(aspect: number): ReadonlyArray<readonly [x: number, y: number, z: number]> {
  const wide = Number.isFinite(aspect) && aspect > 0 ? Math.min(aspect, 2) : 1;
  const lower = Array.from({ length: RAIN.streaks / 2 }, (_, i) => {
    const ahead = RAIN.near + hash(i, 1) * (RAIN.far - RAIN.near);
    const x = (hash(i, 2) * 2 - 1) * (0.5 + ahead * 0.5 * wide);
    return [x, RAIN.bottom + hash(i, 3) * RAIN.period, -ahead] as const;
  });
  return [...lower, ...lower.map(([x, y, z]) => [x, y + RAIN.period, z] as const)];
}

/** How far the whole rain has dropped after `seconds`: 0 down to one period, round again. */
export function rainDrop(seconds: number): number {
  return Number.isFinite(seconds) ? -((seconds * RAIN.speed) % RAIN.period) : 0;
}
