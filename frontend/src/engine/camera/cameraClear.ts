// Nothing tall between the hero's head and the camera (S310-AC13): the camera comes in along its own line to just short
// of the first solid. The view (distance, turn, tilt) is never written. A place names its tall solids (walls, towers;
// a room's walls and shelves). Pure, no three; a call allocates nothing.
import type { Box, Disc, TurnedBox } from "../move/solids";
import type { Vec3 } from "./cameraFit";

/** A solid with a height: it stands from the ground to `h` metres. */
export type Tall = (Box | TurnedBox | Disc) & { readonly h: number };

/** The camera stops this far short. Less than the mover's radius, so his head is never inside a solid's margin. */
export const CAMERA_MARGIN = 0.25;
/** Nearer his head than this, he is not drawn: he would fill the screen. */
export const HIDE_HERO_M = 1.2;

/** True when the camera, this many metres from his head, is too near to draw him. */
export function heroHiddenAt(distance: number): boolean {
  return distance < HIDE_HERO_M;
}

/** Coming back out, each frame closes 1 - e^(-4 dt) of the gap. */
export const EASE_OUT_RATE = 4;

/** The stretch of the line, as shares of it, that is inside every slab clipped so far. */
let enter = 0;
let leave = 1;

/** Clips the stretch to where `from + t * run` is between `lo` and `hi`. */
function slab(from: number, run: number, lo: number, hi: number): void {
  if (run === 0) {
    if (from <= lo || from >= hi) leave = -1;
    return;
  }
  const a = (lo - from) / run;
  const b = (hi - from) / run;
  enter = Math.max(enter, Math.min(a, b));
  leave = Math.min(leave, Math.max(a, b));
}

/**
 * How much of the line from `head` to `cam` is clear, as a share of it: 1 when nothing tall is between them, else up to
 * where the line first comes within the margin of a solid. A line that passes over a solid's top is not stopped.
 */
export function clearShare(head: Readonly<Vec3>, cam: Readonly<Vec3>, solids: readonly Tall[], margin: number = CAMERA_MARGIN): number {
  const rx = cam.x - head.x;
  const ry = cam.y - head.y;
  const rz = cam.z - head.z;
  const flat = rx * rx + rz * rz;
  let share = 1;
  for (let i = 0; i < solids.length; i += 1) {
    const s = solids[i]!;
    const top = s.h + margin;
    if (head.y >= top && cam.y >= top) continue;
    enter = 0;
    leave = share;
    if (!("kind" in s)) {
      slab(head.x, rx, s.minX - margin, s.maxX + margin);
      slab(head.z, rz, s.minZ - margin, s.maxZ + margin);
    } else {
      const dx = head.x - s.x;
      const dz = head.z - s.z;
      // Far from the whole line: skip before any turning.
      const reach = (s.kind === "disc" ? s.r : (s.w + s.d) / 2) + 2 * margin;
      const near = flat > 0 ? Math.min(1, Math.max(0, -(dx * rx + dz * rz) / flat)) : 0;
      if ((dx + rx * near) ** 2 + (dz + rz * near) ** 2 > reach * reach) continue;
      if (s.kind === "turned") {
        const c = Math.cos(s.angle);
        const n = Math.sin(s.angle);
        slab(dx * c - dz * n, rx * c - rz * n, -s.w / 2 - margin, s.w / 2 + margin);
        slab(dx * n + dz * c, rx * n + rz * c, -s.d / 2 - margin, s.d / 2 + margin);
      } else {
        const r = s.r + margin;
        const half = dx * rx + dz * rz;
        const under = half * half - flat * (dx * dx + dz * dz - r * r);
        if (flat === 0) slab(dx * dx + dz * dz, 0, -1, r * r);
        else if (under <= 0) continue;
        else {
          enter = Math.max(enter, (-half - Math.sqrt(under)) / flat);
          leave = Math.min(leave, (-half + Math.sqrt(under)) / flat);
        }
      }
    }
    slab(head.y, ry, -1, top);
    if (enter < leave) share = enter;
  }
  return share;
}

/**
 * The share to draw with: in at once, out eased. `was` is last frame's; under reduced or unknown motion (`reduced` not
 * false), out is at once too. A bad time holds.
 */
export function holdShare(was: number, clear: number, dt: number, reduced: boolean | undefined): number {
  if (clear <= was || reduced !== false) return clear;
  if (!(dt > 0) || !Number.isFinite(dt)) return was;
  return was + (clear - was) * (1 - Math.exp(-EASE_OUT_RATE * dt));
}
