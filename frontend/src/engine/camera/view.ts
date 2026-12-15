// The player's view round the hero (S304-AC5, AC7, AC9; S308-AC1 start view; S304 plan decision 5): turn (yaw), tilt (pitch) and
// distance (zoom, a share of S301's fit distance). Pure and allocation free: every function writes into the view
// it is given. Angles are in degrees. The view never glides: it changes only when input changes it (AC9).


export interface View {
  /** Degrees, in (-180, 180]. 0 stands behind the hero (+z); more turns the view left (the camera swings right). */
  yaw: number;
  /** Degrees above the ground, PITCH_MIN to PITCH_MAX. */
  pitch: number;
  /** Times S301's fit distance, ZOOM_MIN to ZOOM_MAX. */
  zoom: number;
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

export const PITCH_MIN = 20;
export const PITCH_MAX = 70;
export const ZOOM_MIN = 0.6;
export const ZOOM_MAX = 1.6;
/** A drag across turns the view by this many degrees per pixel; right swings the camera left (yaw falls). */
export const DRAG_YAW_PER_PX = 0.3;
/** A drag down raises the camera by this many degrees per pixel. */
export const DRAG_PITCH_PER_PX = 0.2;
/** Keys: degrees per second of turn and of tilt. */
export const KEY_YAW_PER_S = 90;
export const KEY_PITCH_PER_S = 45;
/** Keys: the zoom changes by this factor each second. */
export const KEY_ZOOM_PER_S = 1.6;
/** The wheel: each 100 px of scroll changes the zoom by 10 %; scrolling up (negative) comes closer. */
export const WHEEL_STEP = 1.1;

/**
 * The start view (S308-AC1, plan decision 1): behind the hero at the lowest tilt, so the town stands in the frame from
 * the first second. A wide screen (width over height 1 or more) starts a little further out than S301's fit, a tall
 * one closer, so its camera stays inside the yard wall. A bad aspect counts as wide. S301's own pitch, PITCH_DEG,
 * stays the framing when no view is given.
 */
export const START_PITCH = 20;
export const START_ZOOM_WIDE = 1.2;
export const START_ZOOM_TALL = 0.7;

export function startZoom(aspect: number): number {
  return Number.isFinite(aspect) && aspect > 0 && aspect < 1 ? START_ZOOM_TALL : START_ZOOM_WIDE;
}

export function newView(aspect = 1): View {
  return { yaw: 0, pitch: START_PITCH, zoom: startZoom(aspect) };
}

/** Back to the start view for a screen of this aspect (S308-AC1). */
export function resetView(v: View, aspect = 1): View {
  v.yaw = 0;
  v.pitch = START_PITCH;
  v.zoom = startZoom(aspect);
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
  let r = a % 360;
  if (r > 180) r -= 360;
  else if (r <= -180) r += 360;
  return r;
}

function clamp(x: number, lo: number, hi: number): number {
  return x < lo ? lo : x > hi ? hi : x;
}

/** A pointer drag of `dx` (right) and `dy` (down) pixels. Non-finite input changes nothing. */
export function dragView(v: View, dx: number, dy: number): View {
  if (!Number.isFinite(dx) || !Number.isFinite(dy)) return v;
  v.yaw = wrapYaw(v.yaw - dx * DRAG_YAW_PER_PX);
  v.pitch = clamp(v.pitch + dy * DRAG_PITCH_PER_PX, PITCH_MIN, PITCH_MAX);
  return v;
}

/** Held view keys over `dt` seconds. No key held, or a bad time, changes nothing (AC9: no glide). */
export function keyView(v: View, k: ViewKeys, dt: number): View {
  if (!(dt > 0) || !Number.isFinite(dt)) return v;
  const turn = (k.left ? 1 : 0) - (k.right ? 1 : 0);
  const tilt = (k.up ? 1 : 0) - (k.down ? 1 : 0);
  const zoom = (k.further ? 1 : 0) - (k.closer ? 1 : 0);
  if (turn !== 0) v.yaw = wrapYaw(v.yaw + turn * KEY_YAW_PER_S * dt);
  if (tilt !== 0) v.pitch = clamp(v.pitch + tilt * KEY_PITCH_PER_S * dt, PITCH_MIN, PITCH_MAX);
  if (zoom !== 0) v.zoom = clamp(v.zoom * Math.pow(KEY_ZOOM_PER_S, zoom * dt), ZOOM_MIN, ZOOM_MAX);
  return v;
}

/** WheelEvent.deltaMode 1 (lines) and 2 (pages) in pixels. */
export const WHEEL_LINE_PX = 16;
export const WHEEL_PAGE_PX = 400;

/** A wheel event's deltaY in pixels, whatever its deltaMode (0 pixels, 1 lines, 2 pages). */
export function wheelPixels(deltaY: number, deltaMode: number): number {
  return deltaMode === 1 ? deltaY * WHEEL_LINE_PX : deltaMode === 2 ? deltaY * WHEEL_PAGE_PX : deltaY;
}

/** A wheel scroll of `deltaY` pixels (WheelEvent.deltaY): up (negative) comes closer. */
export function wheelZoom(v: View, deltaY: number): View {
  if (!Number.isFinite(deltaY)) return v;
  v.zoom = clamp(v.zoom * Math.pow(WHEEL_STEP, deltaY / 100), ZOOM_MIN, ZOOM_MAX);
  return v;
}

/** Two fingers moved from `before` to `after` pixels apart: apart comes closer. Bad distances change nothing. */
export function pinchZoom(v: View, before: number, after: number): View {
  if (!(before > 0) || !(after > 0) || !Number.isFinite(before) || !Number.isFinite(after)) return v;
  v.zoom = clamp((v.zoom * before) / after, ZOOM_MIN, ZOOM_MAX);
  return v;
}
