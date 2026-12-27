// The player's view round the hero, as in Aladdin (S310-AC4 to AC7, S304-AC9; S310 plan decision 4): an orbit of
// turn (yaw) and tilt (pitch) in radians and a distance in metres. Pure and allocation free: every function writes
// into the view it is given. The view never glides: it changes only when input changes it (S304-AC9).

export interface View {
  /** Radians, in (-pi, pi]. 0 stands behind the hero (+z); more turns the view left (the camera swings right). */
  yaw: number;
  /** Radians, PITCH_MIN to PITCH_MAX. Positive raises the camera; below CAMERA_PITCH_MIN only the aim lifts. */
  pitch: number;
  /** Metres from the hero's focus, DISTANCE_MIN to DISTANCE_MAX. */
  distance: number;
}

export interface ViewKeys {
  /** Q: the view turns left. */
  left: boolean;
  /** E: the view turns right. */
  right: boolean;
  /** R: the camera rises. */
  up: boolean;
  /** F: the camera lowers. */
  down: boolean;
  /** + : closer. */
  closer: boolean;
  /** - : further. */
  further: boolean;
}

const DEG = Math.PI / 180;

// Source: Aladdin frontend/src/game3d/movement.ts and useOrbit.ts at 7ced1af (limits, look speed, wheel step, start).
export const PITCH_MIN = -1.4;
export const PITCH_MAX = 1.25;
/** The lowest the camera itself goes, as an angle above the focus; the aim lifts below it (S310-AC4). */
export const CAMERA_PITCH_MIN = 0.05;
export const DISTANCE_MIN = 3;
export const DISTANCE_MAX = 11;
/** A mouse look turns and tilts the view by this many radians a pixel (S310-AC3). */
export const LOOK_PER_PX = 0.0025;
/** Each wheel notch moves the camera this many metres, whatever the notch's size (S310-AC13). */
export const WHEEL_STEP_M = 0.8;
export const START_YAW = 0;
export const START_PITCH = 0.45;
/** The start distance on a screen at least as wide as tall (S310-AC7). */
export const START_DISTANCE = 7;

// Mr Market's own: the phone's finger drag (S304's rates, in radians) and the view keys (3D standard rule 34).
/** A finger drag across turns the view by this many radians a pixel; right swings the camera left (yaw falls). */
export const DRAG_YAW_PER_PX = 0.3 * DEG;
/** A finger drag down raises the camera by this many radians a pixel. */
export const DRAG_PITCH_PER_PX = 0.2 * DEG;
/** Keys: radians per second of turn (Q, E) and of tilt (R, F). */
export const KEY_YAW_PER_S = Math.PI / 2;
export const KEY_PITCH_PER_S = Math.PI / 4;
/** Keys: the distance changes by this factor each second (+, -). */
export const KEY_ZOOM_PER_S = 1.6;

/**
 * The start distance for a screen of this width over height (S310-AC7, 3D standard rule 46): 7 m when at least as
 * wide as tall; a taller screen starts 7 / aspect away, at most 11 m. A bad aspect counts as wide.
 */
export function startDistance(aspect: number): number {
  if (!(Number.isFinite(aspect) && aspect > 0 && aspect < 1)) return START_DISTANCE;
  return Math.min(DISTANCE_MAX, START_DISTANCE / aspect);
}

export function newView(aspect = 1): View {
  return { yaw: START_YAW, pitch: START_PITCH, distance: startDistance(aspect) };
}

/**
 * Back to the start view for a screen of this aspect (S310-AC7). A place may name its own start tilt (S103 plan
 * decision 5), kept in the pitch range; an unknown one is the yard's.
 */
export function resetView(v: View, aspect = 1, pitch = START_PITCH): View {
  v.yaw = START_YAW;
  v.pitch = Number.isFinite(pitch) ? clamp(pitch, PITCH_MIN, PITCH_MAX) : START_PITCH;
  v.distance = startDistance(aspect);
  return v;
}

export function newViewKeys(): ViewKeys {
  return { left: false, right: false, up: false, down: false, closer: false, further: false };
}

export function releaseViewKeys(k: ViewKeys): void {
  k.left = k.right = k.up = k.down = k.closer = k.further = false;
}

/** Which view key a KeyboardEvent.code is, by its place on the board so any layout works; null if none. */
export function viewKeyOf(code: string | undefined): keyof ViewKeys | null {
  switch (code) {
    case "KeyQ":
      return "left";
    case "KeyE":
      return "right";
    case "KeyR":
      return "up";
    case "KeyF":
      return "down";
    case "Equal":
    case "NumpadAdd":
      return "closer";
    case "Minus":
    case "NumpadSubtract":
      return "further";
    default:
      return null;
  }
}

const FIELDS = new Set(["INPUT", "TEXTAREA", "SELECT"]);

/**
 * Sets a view key from a key event's code. Returns true if the key is one of the view's. A key pressed while a text
 * field has focus (`tag`, the target's tag name) is the field's, never the view's; letting a key go always counts.
 */
export function setViewKey(k: ViewKeys, code: string | undefined, on: boolean, tag?: string): boolean {
  const id = viewKeyOf(code);
  if (!id) return false;
  if (on && typeof tag === "string" && FIELDS.has(tag.toUpperCase())) return false;
  k[id] = on;
  return true;
}

function wrapYaw(a: number): number {
  const TAU = Math.PI * 2;
  let r = a % TAU;
  if (r > Math.PI) r -= TAU;
  else if (r <= -Math.PI) r += TAU;
  return r;
}

function clamp(x: number, lo: number, hi: number): number {
  return x < lo ? lo : x > hi ? hi : x;
}

function turn(v: View, dYaw: number, dPitch: number): View {
  v.yaw = wrapYaw(v.yaw + dYaw);
  v.pitch = clamp(v.pitch + dPitch, PITCH_MIN, PITCH_MAX);
  return v;
}

/**
 * A mouse move of `dx` (right) and `dy` (down) pixels while the mouse is captured or the left button drags (S310-AC3):
 * right turns the view right (the camera swings left), down raises the camera. Non-finite input changes nothing.
 */
export function lookView(v: View, dx: number, dy: number): View {
  if (!Number.isFinite(dx) || !Number.isFinite(dy)) return v;
  return turn(v, -dx * LOOK_PER_PX, dy * LOOK_PER_PX);
}

/** A finger drag of `dx` (right) and `dy` (down) pixels (S310-AC5). Non-finite input changes nothing. */
export function dragView(v: View, dx: number, dy: number): View {
  if (!Number.isFinite(dx) || !Number.isFinite(dy)) return v;
  return turn(v, -dx * DRAG_YAW_PER_PX, dy * DRAG_PITCH_PER_PX);
}

/** Held view keys over `dt` seconds. No key held, or a bad time, changes nothing (S304-AC9: no glide). */
export function keyView(v: View, k: ViewKeys, dt: number): View {
  if (!(dt > 0) || !Number.isFinite(dt)) return v;
  const yaw = (k.left ? 1 : 0) - (k.right ? 1 : 0);
  const tilt = (k.up ? 1 : 0) - (k.down ? 1 : 0);
  const zoom = (k.further ? 1 : 0) - (k.closer ? 1 : 0);
  if (yaw !== 0 || tilt !== 0) turn(v, yaw * KEY_YAW_PER_S * dt, tilt * KEY_PITCH_PER_S * dt);
  if (zoom !== 0) v.distance = clamp(v.distance * Math.pow(KEY_ZOOM_PER_S, zoom * dt), DISTANCE_MIN, DISTANCE_MAX);
  return v;
}

/** One wheel event of `deltaY` (WheelEvent.deltaY): up (negative) comes 0.8 m closer, down steps 0.8 m back (S310-AC13). */
export function wheelStep(v: View, deltaY: number): View {
  if (!Number.isFinite(deltaY) || deltaY === 0) return v;
  v.distance = clamp(v.distance + Math.sign(deltaY) * WHEEL_STEP_M, DISTANCE_MIN, DISTANCE_MAX);
  return v;
}

/** Two fingers moved from `before` to `after` pixels apart: apart comes closer. Bad distances change nothing. */
export function pinchZoom(v: View, before: number, after: number): View {
  if (!(before > 0) || !(after > 0) || !Number.isFinite(before) || !Number.isFinite(after)) return v;
  v.distance = clamp((v.distance * before) / after, DISTANCE_MIN, DISTANCE_MAX);
  return v;
}
