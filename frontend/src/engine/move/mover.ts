// The mover (S301-AC2, S301-AC10, S304-AC1, S304-AC2, S306-AC1, S306-AC2; 3D standard rules 6 and 29; S301 plan decision 14, S304 plan
// decisions 1 to 3). A 0.35 m circle against boxes in XZ, a fixed 1/60 s step, at most 3 steps per drawn frame.
// Speed builds and falls at constant rates (weight); a new way is taken at a faster rate.
// Pure and allocation free: it writes into the state it is given. No three.js here.

export interface Box {
  readonly minX: number;
  readonly maxX: number;
  readonly minZ: number;
  readonly maxZ: number;
}

export interface MoverState {
  x: number;
  z: number;
  /** Radians; 0 faces +z, a quarter turn faces +x. Eased, never snapped. */
  heading: number;
  /** Frame time not yet spent on a step, in seconds. */
  accum: number;
  /** Ground velocity, m/s. */
  vx: number;
  vz: number;
}

/** How fast speed builds and falls, in m/s². */
export interface MoverRates {
  readonly accel: number;
  readonly decel: number;
  /** Toward a new way: a turn, a reversal, a slide along a wall. */
  readonly redirect: number;
}

export const MOVER_RADIUS = 0.35;
export const WALK_SPEED = 4;
/** Top speed while Shift is held: 1.5 times the walk, as fast as the run clip keeps pace (S306 plan decisions 1, 4). */
export const RUN_SPEED = 6;
/** The top speed for a held (true) or let-go (false) Shift. The mover's weight eases between them. */
export function topSpeed(run: boolean): number {
  return run ? RUN_SPEED : WALK_SPEED;
}
export const STEP_S = 1 / 60;
export const MAX_STEPS = 3;
/** How fast the heading eases, per second (higher is quicker): a half turn is within 10 degrees by 0.15 s. */
export const TURN_RATE = 24;
/** Speed builds at this rate: 0 to 4 m/s in 1/6 s. */
export const ACCEL = 24;
/** Speed falls at this rate: 4 m/s to 0 in 1/8 s, over 0.25 m. */
export const DECEL = 32;
/** A new way is taken at this rate: a quarter turn at 4 m/s in under 0.1 s, a reversal in 1/8 s (S304-AC2). */
export const REDIRECT = 64;
/** The yard's weight (S304-AC1, AC2). */
export const WEIGHT: MoverRates = Object.freeze({ accel: ACCEL, decel: DECEL, redirect: REDIRECT });
/** No weight: speed is the wish at once (S301's first mover; S301-AC10's tests use it to test the push-out alone). */
export const INSTANT: MoverRates = Object.freeze({
  accel: Number.POSITIVE_INFINITY,
  decel: Number.POSITIVE_INFINITY,
  redirect: Number.POSITIVE_INFINITY,
});

const EPS = 1e-9;
const PASSES = 4;

export function newMover(x: number, z: number): MoverState {
  return { x, z, heading: 0, accum: 0, vx: 0, vz: 0 };
}

function wrapAngle(a: number): number {
  const TAU = Math.PI * 2;
  let r = a % TAU;
  if (r > Math.PI) r -= TAU;
  else if (r <= -Math.PI) r += TAU;
  return r;
}

/** Eases `current` toward `target` the short way round; frame-rate independent. */
export function smoothAngle(current: number, target: number, dt: number, rate: number): number {
  if (!(dt > 0) || !(rate > 0)) return current;
  const diff = wrapAngle(target - current);
  if (diff === 0) return current;
  const k = 1 - Math.exp(-rate * dt);
  return wrapAngle(current + diff * k);
}

/** Pushes the circle out of one box. Returns true if it moved. */
function pushOut(s: MoverState, b: Box): boolean {
  const cx = s.x < b.minX ? b.minX : s.x > b.maxX ? b.maxX : s.x;
  const cz = s.z < b.minZ ? b.minZ : s.z > b.maxZ ? b.maxZ : s.z;
  const dx = s.x - cx;
  const dz = s.z - cz;
  const d2 = dx * dx + dz * dz;
  if (d2 >= MOVER_RADIUS * MOVER_RADIUS) return false;
  if (d2 > EPS) {
    const d = Math.sqrt(d2);
    const k = MOVER_RADIUS / d;
    s.x = cx + dx * k;
    s.z = cz + dz * k;
    return true;
  }
  // Centre is inside the box: leave by the nearest face.
  const toMinX = s.x - b.minX;
  const toMaxX = b.maxX - s.x;
  const toMinZ = s.z - b.minZ;
  const toMaxZ = b.maxZ - s.z;
  const m = Math.min(toMinX, toMaxX, toMinZ, toMaxZ);
  if (m === toMinX) s.x = b.minX - MOVER_RADIUS;
  else if (m === toMaxX) s.x = b.maxX + MOVER_RADIUS;
  else if (m === toMinZ) s.z = b.minZ - MOVER_RADIUS;
  else s.z = b.maxZ + MOVER_RADIUS;
  return true;
}

/** Returns true if any box pushed the circle. */
function resolve(s: MoverState, boxes: readonly Box[]): boolean {
  let any = false;
  for (let pass = 0; pass < PASSES; pass++) {
    let moved = false;
    for (let i = 0; i < boxes.length; i++) {
      if (pushOut(s, boxes[i])) moved = true;
    }
    if (!moved) return any;
    any = true;
  }
  return any;
}

/** Cosine above which the velocity and the wish count as the same way (about 2.6 degrees). */
const SAME_WAY = 0.999;

/**
 * One step of velocity toward the wish (`ux`, `uz` a unit way, `want` the wanted speed; 0 to stop).
 * The same way: speed builds at `accel` and falls at `decel`. Standing still or stopping likewise.
 * A new way (a turn, a reversal, a wall): the velocity moves straight toward the wish at `redirect`,
 * so a turn sheds its old way fast and a wall slide keeps the share along the wall.
 */
function steer(s: MoverState, ux: number, uz: number, want: number, rates: MoverRates): void {
  const tx = ux * want;
  const tz = uz * want;
  const v = Math.hypot(s.vx, s.vz);
  let rate: number;
  if (!(want > 0)) rate = rates.decel;
  else if (v === 0) rate = rates.accel;
  else if ((s.vx * ux + s.vz * uz) / v > SAME_WAY) rate = want > v ? rates.accel : rates.decel;
  else rate = rates.redirect;
  const dx = tx - s.vx;
  const dz = tz - s.vz;
  const gap = Math.hypot(dx, dz);
  const step = rate * STEP_S;
  if (!(gap > step)) {
    s.vx = tx;
    s.vz = tz;
    return;
  }
  s.vx += (dx / gap) * step;
  s.vz += (dz / gap) * step;
}

/**
 * Spends `dt` seconds of frame time: whole 1/60 s steps, at most MAX_STEPS; the rest is dropped.
 * `wishX`, `wishZ` is the wanted way, length 0 to 1 (longer is cut to 1; not finite counts as none).
 * Returns the number of steps run. The state is changed in place.
 */
export function advanceMover(
  s: MoverState,
  wishX: number,
  wishZ: number,
  dt: number,
  boxes: readonly Box[],
  speed: number = WALK_SPEED,
  rates: MoverRates = WEIGHT,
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

  for (let i = 0; i < steps; i++) {
    steer(s, ux, uz, want, rates);
    const x0 = s.x;
    const z0 = s.z;
    s.x += s.vx * STEP_S;
    s.z += s.vz * STEP_S;
    if (moving) s.heading = smoothAngle(s.heading, target, STEP_S, TURN_RATE);
    if (resolve(s, boxes)) {
      // A box cut the step: velocity becomes the real move, never more, so it cannot build against a wall.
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
