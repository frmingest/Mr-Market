// Camera framing and follow (S301-AC2, S304-AC5, AC7; S308-AC1; 3D standard rules 6 and 46; S301 plan decision 14,
// S304 plan decision 5). One pure fit function; follow is frame-rate independent. Writes into passed objects.
import type { View } from "./view";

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
 * With a `view`, the distance is times its zoom, the pitch is its own, and the offset is turned by its yaw
 * round the figure; a view at PITCH_DEG and zoom 1, turned 0, gives exactly the offset without one.
 */
export function cameraOffset(aspect: number, fovDeg: number, out: Vec3, view?: Readonly<View>): Vec3 {
  const a = Number.isFinite(aspect) && aspect > 0 ? aspect : 1;
  const half = (Math.min(Math.max(fovDeg, 1), 170) * Math.PI) / 360;
  const tanV = Math.tan(half);
  const tanFit = tanV * Math.min(1, a);
  const dist = (FIT_RADIUS / tanFit) * (view ? view.zoom : 1);
  const pitch = ((view ? view.pitch : PITCH_DEG) * Math.PI) / 180;
  const yaw = view ? (view.yaw * Math.PI) / 180 : 0;
  const flat = Math.cos(pitch) * dist;
  out.x = Math.sin(yaw) * flat;
  out.y = Math.sin(pitch) * dist;
  out.z = Math.cos(yaw) * flat;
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

/**
 * Where a world point lands in the frame (S308-AC1, plan decision 2): shares of the frame's width and height, 0 at the
 * left and bottom, 1 at the right and top. The camera stands at the figure plus `cameraOffset` and looks at the figure
 * on the ground, as the camera rig does. Null if the point is behind the camera.
 */
export function frameShare(
  aspect: number,
  fovDeg: number,
  view: Readonly<View>,
  figure: Vec2,
  point: Vec3,
): { x: number; y: number } | null {
  const a = Number.isFinite(aspect) && aspect > 0 ? aspect : 1;
  const o = cameraOffset(a, fovDeg, { x: 0, y: 0, z: 0 }, view);
  const cam = { x: figure.x + o.x, y: o.y, z: figure.z + o.z };
  const f = norm({ x: figure.x - cam.x, y: -cam.y, z: figure.z - cam.z });
  const r = norm({ x: -f.z, y: 0, z: f.x }); // forward x world up
  const u = { x: r.y * f.z - r.z * f.y, y: r.z * f.x - r.x * f.z, z: r.x * f.y - r.y * f.x };
  const rel = { x: point.x - cam.x, y: point.y - cam.y, z: point.z - cam.z };
  const depth = dot(rel, f);
  if (!(depth > 0)) return null;
  const tanV = Math.tan((Math.min(Math.max(fovDeg, 1), 170) * Math.PI) / 360);
  const ndcY = dot(rel, u) / (depth * tanV);
  const ndcX = dot(rel, r) / (depth * tanV * a);
  return { x: (ndcX + 1) / 2, y: (ndcY + 1) / 2 };
}

const dot = (p: Vec3, q: Vec3): number => p.x * q.x + p.y * q.y + p.z * q.z;
function norm(p: Vec3): Vec3 {
  const l = Math.hypot(p.x, p.y, p.z) || 1;
  return { x: p.x / l, y: p.y / l, z: p.z / l };
}
