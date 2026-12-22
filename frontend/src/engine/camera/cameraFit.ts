// The camera as in Aladdin (S310-AC4, AC7, AC8; S310 plan decision 5): where it stands for a view, how high its aim
// lifts when the view tilts up past level, and how it follows. Pure; every function writes into the objects it is given.
import { CAMERA_PITCH_MIN, type View } from "./view";

// Source: Aladdin frontend/src/game3d/movement.ts (cameraOffset, lookUpHeight) and Player.tsx (FOCUS_HEIGHT,
// CAMERA_FOLLOW, the follow lerp) at 7ced1af.
/** The camera aims at this height above the hero's feet. */
export const FOCUS_HEIGHT = 1.5;
/** The focus above the ground for a hero drawn `heroY` up: it rises with a jump, and stays level under reduced or unknown motion (S311-AC5). */
export function focusHeight(heroY: number, reduced: boolean | undefined): number {
  return reduced === false ? FOCUS_HEIGHT + heroY : FOCUS_HEIGHT;
}
/** Follow rate, per second: each frame closes 1 - e^(-14 dt) of the gap. */
export const FOLLOW_RATE = 14;
/** The view's height, top to bottom, in degrees. */
export const FOV = 60;

export interface Vec3 {
  x: number;
  y: number;
  z: number;
}

/**
 * Where the camera stands relative to the focus for a view: turned by its yaw round the hero, raised by its pitch,
 * its distance away. The camera itself never goes below CAMERA_PITCH_MIN; a lower pitch only lifts the aim.
 */
export function cameraOffset(view: Readonly<View>, out: Vec3): Vec3 {
  const p = Math.max(view.pitch, CAMERA_PITCH_MIN);
  const flat = Math.cos(p) * view.distance;
  out.x = Math.sin(view.yaw) * flat;
  out.y = Math.sin(p) * view.distance;
  out.z = Math.cos(view.yaw) * flat;
  return out;
}

/**
 * How far above the focus the camera aims: 0 while it looks down at the hero; once the view tilts past the camera's
 * lowest angle, the aim rises, so from a tower's foot the player can look up it (S310-AC4).
 */
export function lookUpHeight(pitch: number, distance: number): number {
  if (!(pitch < CAMERA_PITCH_MIN)) return 0;
  const up = CAMERA_PITCH_MIN - pitch;
  return Math.tan(up) * Math.cos(CAMERA_PITCH_MIN) * distance + Math.sin(CAMERA_PITCH_MIN) * distance;
}

/** Moves `cam` toward `target` by 1 - e^(-rate dt) of the gap; never past it. A bad time or rate changes nothing. */
export function followStep(cam: Vec3, target: Readonly<Vec3>, dt: number, rate: number = FOLLOW_RATE): Vec3 {
  if (!(dt > 0) || !Number.isFinite(dt) || !(rate > 0)) return cam;
  const k = 1 - Math.exp(-rate * dt);
  cam.x += (target.x - cam.x) * k;
  cam.y += (target.y - cam.y) * k;
  cam.z += (target.z - cam.z) * k;
  return cam;
}

/**
 * One frame of the camera's place (S310-AC8, AC7): set in place on a visit's first frame and whenever reduced motion
 * is on or unknown (`reduced` not false, 3D standard rule 31); otherwise eased at FOLLOW_RATE.
 */
export function placeCamera(cam: Vec3, target: Readonly<Vec3>, dt: number, reduced: boolean | undefined, first: boolean): Vec3 {
  if (first || reduced !== false) {
    cam.x = target.x;
    cam.y = target.y;
    cam.z = target.z;
    return cam;
  }
  return followStep(cam, target, dt);
}
