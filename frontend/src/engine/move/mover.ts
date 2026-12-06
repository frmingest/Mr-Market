// The mover (S301-AC2, S301-AC10; 3D standard rules 6 and 29, plan decision 14).
// A 0.35 m circle against boxes in XZ, a fixed 1/60 s step, at most 3 steps per drawn frame.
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
}

export const MOVER_RADIUS = 0.35;
export const WALK_SPEED = 4;
export const STEP_S = 1 / 60;
export const MAX_STEPS = 3;
/** How fast the heading eases, per second (higher is quicker). */
export const TURN_RATE = 12;

const EPS = 1e-9;
const PASSES = 4;

export function newMover(x: number, z: number): MoverState {
  return { x, z, heading: 0, accum: 0 };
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

function resolve(s: MoverState, boxes: readonly Box[]): void {
  for (let pass = 0; pass < PASSES; pass++) {
    let moved = false;
    for (let i = 0; i < boxes.length; i++) {
      if (pushOut(s, boxes[i])) moved = true;
    }
    if (!moved) return;
  }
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

  for (let i = 0; i < steps; i++) {
    if (moving) {
      s.x += wx * speed * STEP_S;
      s.z += wz * speed * STEP_S;
      s.heading = smoothAngle(s.heading, target, STEP_S, TURN_RATE);
    }
    resolve(s, boxes);
  }
  return steps;
}
