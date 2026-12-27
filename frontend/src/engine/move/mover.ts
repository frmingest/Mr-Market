// The mover (S301-AC2, S301-AC10, S310-AC1, S310-AC2; 3D standard rules 6 and 29; S301 plan decision 14, S310 plan
// decision 1). A 0.35 m circle against the solids of `solids.ts` in XZ, a fixed 1/60 s step, at most 3 steps per drawn frame.
// As in Aladdin: the speed is the wish from the first step and 0 on the first step without one; the facing turns
// a fifth of the gap each step while moving. A jump (S311) changes only the height: boxes block at every height. Pure and allocation free: it writes into the state it is given. No three.js here.

import { depthIn, pushOut, type Solid } from "./solids";

export type { Box } from "./solids";

export interface MoverState {
  x: number;
  z: number;
  /** Metres the feet are above the ground: 0 standing, never below (S311-AC1). */
  y: number;
  /** Radians; 0 faces +z, a quarter turn faces +x. Turned a share of the gap each step, never snapped. */
  heading: number;
  /** Frame time not yet spent on a step, in seconds. */
  accum: number;
  /** Ground velocity, m/s. */
  vx: number;
  vz: number;
  /** Upward speed, m/s; 0 on the ground. */
  vy: number;
  /** Where the last fixed step began: the drawn hero glides from here to (x, z, heading) (S310-AC12). */
  fromX: number;
  fromY: number;
  fromZ: number;
  fromHeading: number;
}

/** Where the hero is drawn. Drawing only: collisions, reach and knocks read the mover. */
export interface Pose {
  x: number;
  y: number;
  z: number;
  heading: number;
}

export const MOVER_RADIUS = 0.35;
// Source: Aladdin frontend/src/game3d/movement.ts at 7ced1af (WALK_SPEED, RUN_SPEED; Player.tsx's facing blend).
export const WALK_SPEED = 6;
/** Top speed while Shift is held. */
export const RUN_SPEED = 11;
/** Aladdin's facing rate, per second: each frame turns min(1, 12 dt) of the gap. */
export const ALADDIN_TURN_RATE = 12;
/** The top speed for a held (true) or let-go (false) Shift. */
export function topSpeed(run: boolean): number {
  return run ? RUN_SPEED : WALK_SPEED;
}
export const STEP_S = 1 / 60;
// Source: Aladdin frontend/src/game3d/movement.ts (JUMP_SPEED) and Scene.tsx (gravity) at 7ced1af.
/** Upward speed as a jump starts, m/s. */
export const JUMP_SPEED = 8.5;
/** How fast the upward speed falls, m/s each second. */
export const GRAVITY = 25;
export const MAX_STEPS = 3;
/** Aladdin's blend at one fixed step: min(1, 12 / 60), a fifth of the gap (S310-AC2). */
export const TURN_SHARE = Math.min(1, ALADDIN_TURN_RATE * STEP_S);

const EPS = 1e-9;
const PASSES = 4;
/** Turned and round things meet at any angle, so their pushes take more rounds to settle. */
const ANGLED_PASSES = 16;
/** A step that leaves him deeper than this in something, and deeper than before, is not taken. */
const MAX_DEPTH = 0.02;

export function newMover(x: number, z: number): MoverState {
  return { x, y: 0, z, heading: 0, accum: 0, vx: 0, vz: 0, vy: 0, fromX: x, fromY: 0, fromZ: z, fromHeading: 0 };
}

/** Puts the mover at a spot, standing and facing +z, with no glide from where it was. */
export function placeMover(s: MoverState, x: number, z: number): void {
  s.x = s.fromX = x;
  s.z = s.fromZ = z;
  s.heading = s.fromHeading = 0;
  s.accum = 0;
  s.vx = 0;
  s.vz = 0;
  land(s);
}

/** Ends any jump where the hero is: on the ground, same spot (S311-AC7). */
export function land(s: MoverState): void {
  s.y = s.fromY = 0;
  s.vy = 0;
}

/** One fixed step of the height: speed first, then height, as Aladdin's engine does (S311-AC1). A jump starts only on the ground. */
function stepHeight(s: MoverState, jump: boolean): void {
  s.fromY = s.y;
  if (s.y === 0) {
    if (!jump) return;
    s.vy = JUMP_SPEED;
  }
  s.vy -= GRAVITY * STEP_S;
  s.y += s.vy * STEP_S;
  if (s.y <= 0) {
    s.y = 0;
    s.vy = 0;
  }
}

function wrapAngle(a: number): number {
  const TAU = Math.PI * 2;
  let r = a % TAU;
  if (r > Math.PI) r -= TAU;
  else if (r <= -Math.PI) r += TAU;
  return r;
}

/** Turns `current` toward `target` by `share` of the gap, the short way round (0 keeps it, 1 snaps). */
export function turnToward(current: number, target: number, share: number): number {
  if (!(share > 0)) return current;
  const diff = wrapAngle(target - current);
  if (diff === 0) return current;
  return wrapAngle(current + diff * Math.min(1, share));
}

/**
 * The pose to draw this frame (S310-AC12): between the last step's start and end, by the share of a step still unspent.
 * Without it a screen that is not exactly in time with the 1/60 s step shows the hero stand, then jump, and the camera
 * shakes with it. It trails the mover by at most one step and never passes it. Writes into `out`.
 */
export function drawnPose(s: Readonly<MoverState>, out: Pose): Pose {
  const t = Math.min(1, s.accum / STEP_S);
  out.x = s.fromX + (s.x - s.fromX) * t;
  out.y = s.fromY + (s.y - s.fromY) * t;
  out.z = s.fromZ + (s.z - s.fromZ) * t;
  out.heading = turnToward(s.fromHeading, s.heading, t);
  return out;
}

/** Returns true if anything pushed the circle. */
function resolve(s: MoverState, solids: readonly Solid[], passes: number): boolean {
  let any = false;
  for (let pass = 0; pass < passes; pass++) {
    let moved = false;
    for (let i = 0; i < solids.length; i++) {
      if (pushOut(s, MOVER_RADIUS, solids[i])) moved = true;
    }
    if (!moved) return any;
    any = true;
  }
  return any;
}

/** How deep the circle at (x, z) is in the solid it is deepest in. */
function deepest(x: number, z: number, solids: readonly Solid[]): number {
  let most = 0;
  for (let i = 0; i < solids.length; i++) most = Math.max(most, depthIn(x, z, MOVER_RADIUS, solids[i]));
  return most;
}

/**
 * Spends `dt` seconds of frame time: whole 1/60 s steps, at most MAX_STEPS; the rest is dropped.
 * `wishX`, `wishZ` is the wanted way, length 0 to 1 (longer is cut to 1; not finite counts as none).
 * `solids` is read afresh on every step, so a caller may pass other ones, or move them, from one call to the next.
 * `held` jumps on every step that starts on the ground; `tap` only on the frame's first, so a tap in the air is lost (S311-AC2).
 * Returns the number of steps run. The state is changed in place.
 */
export function advanceMover(
  s: MoverState,
  wishX: number,
  wishZ: number,
  dt: number,
  solids: readonly Solid[],
  speed: number = WALK_SPEED,
  held = false,
  tap = false,
): number {
  if (!(dt > 0) || !Number.isFinite(dt)) return 0;
  s.accum += dt;
  let steps = Math.floor((s.accum + EPS) / STEP_S);
  if (steps > MAX_STEPS) {
    steps = MAX_STEPS;
    s.accum = 0; // the rest is dropped, not owed
  } else {
    s.accum -= steps * STEP_S;
    if (s.accum < 0) s.accum = 0;
  }

  let wx = Number.isFinite(wishX) ? wishX : 0;
  let wz = Number.isFinite(wishZ) ? wishZ : 0;
  const len = Math.hypot(wx, wz);
  if (len > 1) {
    wx /= len;
    wz /= len;
  }
  const moving = len > EPS;
  const target = moving ? Math.atan2(wx, wz) : 0;
  // After the cut, (wx, wz) is as long as the stick is pushed (0 to 1): its way and its share of the speed.
  const strength = moving ? Math.hypot(wx, wz) : 0;
  const ux = moving ? wx / strength : 0;
  const uz = moving ? wz / strength : 0;
  const want = strength * speed;
  // Square boxes alone (the yard) keep their own rule, unchanged.
  let angled = false;
  for (let i = 0; i < solids.length; i++) if ("kind" in solids[i]) angled = true;

  for (let i = 0; i < steps; i++) {
    // The velocity is the wish at once, and 0 with none (S310-AC1).
    s.vx = ux * want;
    s.vz = uz * want;
    const x0 = (s.fromX = s.x);
    const z0 = (s.fromZ = s.z);
    s.fromHeading = s.heading;
    stepHeight(s, held || (tap && i === 0));
    s.x += s.vx * STEP_S;
    s.z += s.vz * STEP_S;
    if (moving) s.heading = turnToward(s.heading, target, TURN_SHARE);
    if (resolve(s, solids, angled ? ANGLED_PASSES : PASSES)) {
      // Squeezed where the pushes cannot settle (a sharp wedge, a gap too narrow): stay put, never creep through.
      if (angled) {
        const depth = deepest(s.x, s.z, solids);
        if (depth > MAX_DEPTH && depth > deepest(x0, z0, solids)) {
          s.x = x0;
          s.z = z0;
        }
      }
      // A solid cut the step: velocity becomes the real move, never more, so the clip's pace reads the real speed.
      const rx = (s.x - x0) / STEP_S;
      const rz = (s.z - z0) / STEP_S;
      const before = Math.hypot(s.vx, s.vz);
      const real = Math.hypot(rx, rz);
      const k = real > before && real > 0 ? before / real : 1;
      s.vx = rx * k;
      s.vz = rz * k;
    }
  }
  return steps;
}
