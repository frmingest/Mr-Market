// The courtyard's drawn shapes as data, and where its sun stands (S319-AC2; plan decisions 8 and 9). Pure, no three.
import { courtyardPlan, wallPieces } from "../../places/courtyard/plan";

/** A box standing with its bottom centre at (x, y, z), turned `angle` about the upright. */
export interface Block {
  readonly x: number;
  readonly y: number;
  readonly z: number;
  readonly w: number;
  readonly h: number;
  readonly d: number;
  readonly angle: number;
}

/** The stones on the wall's top, as the yard's wall has: `count` to a piece, at the outer face. */
export const MERLON = { w: 1.2, h: 0.7, d: 0.55, count: 5 } as const;

/** Every wall piece and the stones along its top: what one mesh draws. */
export function wallBlocks(): readonly Block[] {
  const { height, segments, radius } = courtyardPlan.wall;
  /** A piece's own share of the ring, without the overlap, so no two stones share ground. */
  const share = 2 * radius * Math.sin(Math.PI / segments);
  return wallPieces().flatMap(({ x, z, w, d, angle }) => {
    const c = Math.cos(angle);
    const n = Math.sin(angle);
    const out = (d - MERLON.d) / 2;
    const stones = Array.from({ length: MERLON.count }, (_, i) => {
      const along = ((i + 0.5) / MERLON.count - 0.5) * share;
      return { x: x + along * c + out * n, y: height, z: z - along * n + out * c, w: MERLON.w, h: MERLON.h, d: MERLON.d, angle };
    });
    return [{ x, y: 0, z, w, h: height, d, angle }, ...stones];
  });
}

/** Whether a step here sounds on stone: the cobbles and the road. */
export function onStone(x: number, z: number): boolean {
  const { cobbleRadius, road } = courtyardPlan;
  return Math.hypot(x, z) <= cobbleRadius || (Math.abs(x) <= road.halfWidth && z > 0 && z <= road.to);
}

/** The shadow box and its lamp (plan decision 8): the yard's 48 m and 1024 dots, following the hero. */
export const SHADOW = { half: 24, dots: 1024, lamp: 60 } as const;
export const DOT = (2 * SHADOW.half) / SHADOW.dots;
/** The camera's far plane here (plan decision 9): from the edge, the far mountains end about 280 m away. */
export const COURTYARD_FAR = 320;

export interface Point {
  x: number;
  y: number;
  z: number;
}

/**
 * Where the sun's target and lamp stand for a hero at (x, z) under a light coming from `at`. The direction is the
 * light's own; only the spot moves, in whole shadow dots across the light's view, so shadow edges hold still.
 * Writes into `target` and `lamp`, so a frame allocates nothing. A light with no direction leaves them.
 */
export function placeSun(x: number, z: number, at: readonly [number, number, number], target: Point, lamp: Point): void {
  const length = Math.hypot(at[0], at[1], at[2]);
  if (!(length > 0) || !Number.isFinite(x) || !Number.isFinite(z)) return;
  const dx = at[0] / length;
  const dy = at[1] / length;
  const dz = at[2] / length;
  // The shadow camera's own right and up, as three.js aims it (up is +y). Straight overhead takes x for right.
  const flat = Math.hypot(dz, dx);
  const rx = flat > 1e-6 ? dz / flat : 1;
  const rz = flat > 1e-6 ? -dx / flat : 0;
  const ux = dy * rz;
  const uy = dz * rx - dx * rz;
  const uz = -dy * rx;
  const across = x * rx + z * rz;
  const up = x * ux + z * uz;
  const moveAcross = Math.round(across / DOT) * DOT - across;
  const moveUp = Math.round(up / DOT) * DOT - up;
  target.x = x + moveAcross * rx + moveUp * ux;
  target.y = moveUp * uy;
  target.z = z + moveAcross * rz + moveUp * uz;
  lamp.x = target.x + dx * SHADOW.lamp;
  lamp.y = target.y + dy * SHADOW.lamp;
  lamp.z = target.z + dz * SHADOW.lamp;
}
