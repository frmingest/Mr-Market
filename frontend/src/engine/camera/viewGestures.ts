// Fingers on the yard to a view gesture (S310-AC5, AC6; S304 plan decision 7), and the touch echo rule (S310-AC3).
// Pure, no DOM, allocation free.
// One finger drags (turn and tilt), two pinch (closer or further); a third is ignored. When a finger lifts, the one left
// carries on from where it is, so nothing jumps.

export interface Touches {
  /** Pointer ids of up to two fingers; -1 is an empty slot. */
  id: [number, number];
  x: [number, number];
  y: [number, number];
}

export type GestureKind = "none" | "drag" | "pinch";

export interface Gesture {
  kind: GestureKind;
  /** Drag: pixels right and down since the last move. */
  dx: number;
  dy: number;
  /** Pinch: the fingers' distance before and after this move, in pixels. */
  before: number;
  after: number;
}

export function newTouches(): Touches {
  return { id: [-1, -1], x: [0, 0], y: [0, 0] };
}

export function newGesture(): Gesture {
  return { kind: "none", dx: 0, dy: 0, before: 0, after: 0 };
}

function slotOf(t: Touches, id: number): number {
  return t.id[0] === id ? 0 : t.id[1] === id ? 1 : -1;
}

/** How many fingers are down. */
export function touchCount(t: Touches): number {
  return (t.id[0] !== -1 ? 1 : 0) + (t.id[1] !== -1 ? 1 : 0);
}

/** A finger comes down. Returns false (and keeps nothing) for a third finger, a repeat, or a bad position. */
export function touchStart(t: Touches, id: number, x: number, y: number): boolean {
  if (!Number.isFinite(x) || !Number.isFinite(y) || id < 0 || slotOf(t, id) !== -1) return false;
  const s = t.id[0] === -1 ? 0 : t.id[1] === -1 ? 1 : -1;
  if (s === -1) return false;
  t.id[s] = id;
  t.x[s] = x;
  t.y[s] = y;
  return true;
}

/** A finger moves: writes the gesture into `out`. A finger we do not hold, or a bad position, gives "none". */
export function touchMove(t: Touches, id: number, x: number, y: number, out: Gesture): Gesture {
  out.kind = "none";
  out.dx = out.dy = out.before = out.after = 0;
  const s = slotOf(t, id);
  if (s === -1 || !Number.isFinite(x) || !Number.isFinite(y)) return out;
  const o = 1 - s;
  if (t.id[o] === -1) {
    out.kind = "drag";
    out.dx = x - t.x[s];
    out.dy = y - t.y[s];
  } else {
    out.kind = "pinch";
    out.before = Math.hypot(t.x[s] - t.x[o], t.y[s] - t.y[o]);
    out.after = Math.hypot(x - t.x[o], y - t.y[o]);
  }
  t.x[s] = x;
  t.y[s] = y;
  return out;
}

/** A finger lifts. The other, if any, keeps its last position, so the next move drags from there with no jump. */
export function touchEnd(t: Touches, id: number): void {
  const s = slotOf(t, id);
  if (s !== -1) t.id[s] = -1;
}

// Source: Aladdin frontend/src/game3d/useOrbit.ts at 7ced1af (TOUCH_MOUSE_GRACE_MS).
/** After a touch the browser sends a made-up mouse click; a mouse event this soon after one is ignored (S310-AC3). */
export const TOUCH_MOUSE_GRACE_MS = 800;

/** True if a mouse event at `now` ms is the browser's echo of a touch at `lastTouch` ms. */
export function isTouchEcho(now: number, lastTouch: number): boolean {
  return Number.isFinite(lastTouch) && now - lastTouch < TOUCH_MOUSE_GRACE_MS;
}
