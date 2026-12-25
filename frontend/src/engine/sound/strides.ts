// Steps and landings from what is drawn (S315-AC10, plan decision 5): the ground covered between two drawn frames, so
// stopped by a wall means no step. Pure; it writes into the state it is given and allocates nothing (3D standard rule 6).

/** Metres between two steps heard: 3 a second at a 6 m/s walk, 4 at an 11 m/s run. The feet move faster than that;
 * a sound for each would rattle (S315 rev 2). */
export const WALK_STRIDE = 2;
export const RUN_STRIDE = 2.75;
/** More than this in one frame is not walking (a frame walks 0.74 m at most): he was put somewhere else. */
export const MOVED_NOT_WALKED = 1;
const STILL = 1e-6;

export interface Strides {
  x: number;
  y: number;
  z: number;
  /** A first frame has been seen. */
  known: boolean;
  /** He was on the way down at the last frame. */
  falling: boolean;
  /** Metres walked since the last step. */
  covered: number;
}

export function newStrides(): Strides {
  return { x: 0, y: 0, z: 0, known: false, falling: false, covered: 0 };
}

export function resetStrides(s: Strides): void {
  s.known = false;
  s.falling = false;
  s.covered = 0;
}

/** One drawn frame: what it sounds like. `y` is how high his feet are. */
export function stride(s: Strides, x: number, y: number, z: number, run: boolean): "step" | "land" | null {
  const moved = s.known ? Math.hypot(x - s.x, z - s.z) : 0;
  const was = s.known ? s.y : 0;
  s.x = x;
  s.y = y;
  s.z = z;
  s.known = true;
  // Down to the ground, or falling and now higher: it touched between the two frames (Space held).
  if (was > 0 && (y === 0 || (s.falling && y > was))) {
    s.falling = false;
    return "land";
  }
  if (y > 0) {
    if (y !== was) s.falling = y < was;
    return null;
  }
  s.falling = false;
  if (moved <= STILL || moved > MOVED_NOT_WALKED) return null;
  s.covered += moved;
  const length = run ? RUN_STRIDE : WALK_STRIDE;
  if (s.covered < length - STILL) return null;
  s.covered = Math.max(0, s.covered - length) % length;
  return "step";
}
