// What stands in the mover's way, seen from above (S301-AC10; S319-AC3, S319-AC9, S319 plan decision 6): square
// boxes, turned boxes, discs and one round outer edge, met by a circle. Plain data. Pure, no three.

/** A box square to the axes. */
export interface Box {
  readonly minX: number;
  readonly maxX: number;
  readonly minZ: number;
  readonly maxZ: number;
}

/** A box of size `w` (its own x) by `d` (its own z) about (x, z), turned `angle` radians as three.js `rotation.y`. */
export interface TurnedBox {
  readonly kind: "turned";
  readonly x: number;
  readonly z: number;
  readonly w: number;
  readonly d: number;
  readonly angle: number;
}

/** A round thing: a trunk, a rock, a round tower, a person. */
export interface Disc {
  readonly kind: "disc";
  readonly x: number;
  readonly z: number;
  readonly r: number;
}

/** The end of the ground: a circle of radius `r` about the centre (0, 0). The walker stays wholly inside it. */
export interface Edge {
  readonly kind: "edge";
  readonly r: number;
}

export type Solid = Box | TurnedBox | Disc | Edge;

/** A spot that a push may move. */
export interface Spot {
  x: number;
  z: number;
}

/** Float noise allowed on turned and round shapes: a circle this little inside one is only touching it. */
const EPS = 1e-9;

/** Pushes a circle of radius `r` out of a square box. Returns true if it moved. */
function pushOutOfBox(s: Spot, r: number, minX: number, maxX: number, minZ: number, maxZ: number, slack: number): boolean {
  const cx = s.x < minX ? minX : s.x > maxX ? maxX : s.x;
  const cz = s.z < minZ ? minZ : s.z > maxZ ? maxZ : s.z;
  const dx = s.x - cx;
  const dz = s.z - cz;
  const d2 = dx * dx + dz * dz;
  if (d2 >= (r - slack) * (r - slack)) return false;
  if (d2 > EPS) {
    const k = r / Math.sqrt(d2);
    s.x = cx + dx * k;
    s.z = cz + dz * k;
    return true;
  }
  // Centre is inside the box: leave by the nearest face.
  const toMinX = s.x - minX;
  const toMaxX = maxX - s.x;
  const toMinZ = s.z - minZ;
  const toMaxZ = maxZ - s.z;
  const m = Math.min(toMinX, toMaxX, toMinZ, toMaxZ);
  if (m === toMinX) s.x = minX - r;
  else if (m === toMaxX) s.x = maxX + r;
  else if (m === toMinZ) s.z = minZ - r;
  else s.z = maxZ + r;
  return true;
}

/** The turned box's own axes, reused so a step allocates nothing. */
const own: Spot = { x: 0, z: 0 };

/** Pushes a circle of radius `r` out of one solid, the shortest way. Returns true if it moved. */
export function pushOut(s: Spot, r: number, solid: Solid): boolean {
  if (!("kind" in solid)) return pushOutOfBox(s, r, solid.minX, solid.maxX, solid.minZ, solid.maxZ, 0);
  if (solid.kind === "turned") {
    const dx = s.x - solid.x;
    const dz = s.z - solid.z;
    const far = r + (solid.w + solid.d) / 2;
    if (dx * dx + dz * dz > far * far) return false;
    const c = Math.cos(solid.angle);
    const n = Math.sin(solid.angle);
    own.x = dx * c - dz * n;
    own.z = dx * n + dz * c;
    const hw = solid.w / 2;
    const hd = solid.d / 2;
    if (!pushOutOfBox(own, r, -hw, hw, -hd, hd, EPS)) return false;
    s.x = solid.x + own.x * c + own.z * n;
    s.z = solid.z - own.x * n + own.z * c;
    return true;
  }
  if (solid.kind === "disc") {
    const dx = s.x - solid.x;
    const dz = s.z - solid.z;
    const min = r + solid.r;
    const d = Math.hypot(dx, dz);
    if (!(d < min - EPS)) return false;
    // At the very centre every way is as short: take +x.
    s.x = solid.x + (d > EPS ? (dx / d) * min : min);
    s.z = solid.z + (d > EPS ? (dz / d) * min : 0);
    return true;
  }
  const max = solid.r - r;
  const d = Math.hypot(s.x, s.z);
  if (!(d > max + EPS)) return false;
  s.x *= max / d;
  s.z *= max / d;
  return true;
}

const probe: Spot = { x: 0, z: 0 };

/** How far a circle of radius `r` at (x, z) must move to leave this solid: 0 when clear or only touching. */
export function depthIn(x: number, z: number, r: number, solid: Solid): number {
  probe.x = x;
  probe.z = z;
  return pushOut(probe, r, solid) ? Math.hypot(probe.x - x, probe.z - z) : 0;
}

const real = (s: Solid): boolean => Object.values(s).every((v) => typeof v === "string" || Number.isFinite(v));

/** Whether a circle of radius `r` fits at (x, z): touching is free. An unknown spot, size or solid is not free. */
export function isFree(x: number, z: number, r: number, solids: readonly Solid[]): boolean {
  if (!Number.isFinite(x) || !Number.isFinite(z) || !Number.isFinite(r)) return false;
  return solids.every((s) => real(s) && depthIn(x, z, r, s) <= EPS);
}
