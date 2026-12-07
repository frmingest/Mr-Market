// Camera framing and follow (S301-AC2; 3D standard rules 6 and 46; plan decision 14).
// One pure fit function; follow is frame-rate independent. Writes into passed objects.

/** Metres around the figure that must stay in frame, side to side and top to bottom. */
export const FIT_RADIUS = 5;
/** Look-down angle in degrees above the ground. */
export const PITCH_DEG = 50;
/** Follow speed, per second. */
export const FOLLOW_RATE = 6;

export interface Vec3 {
  x: number;
  y: number;
  z: number;
}

export interface Vec2 {
  x: number;
  z: number;
}

/**
 * Where the camera stands relative to the figure: behind (+z) and above.
 * Far enough that FIT_RADIUS fits both across and up and down, so a tall portrait frame
 * (aspect below 1) stands further back than a wide one. `fovDeg` is the vertical field of view.
 */
export function cameraOffset(aspect: number, fovDeg: number, out: Vec3): Vec3 {
  const a = Number.isFinite(aspect) && aspect > 0 ? aspect : 1;
  const half = (Math.min(Math.max(fovDeg, 1), 170) * Math.PI) / 360;
  const tanV = Math.tan(half);
  const tanFit = tanV * Math.min(1, a);
  const dist = FIT_RADIUS / tanFit;
  const pitch = (PITCH_DEG * Math.PI) / 180;
  out.x = 0;
  out.y = Math.sin(pitch) * dist;
  out.z = Math.cos(pitch) * dist;
  return out;
}

/** Moves `cam` toward `target` by an eased share of the gap; never past it. */
export function followStep(cam: Vec2, target: Vec2, dt: number, rate: number = FOLLOW_RATE): Vec2 {
  if (!(dt > 0) || !Number.isFinite(dt) || !(rate > 0)) return cam;
  const k = 1 - Math.exp(-rate * dt);
  cam.x += (target.x - cam.x) * k;
  cam.z += (target.z - cam.z) * k;
  return cam;
}
