// Mr Market and his cart as a list of plain shapes, per look (S101-AC1, AC2, AC29; plan decisions 3, 4 and 9).
// Pure, no three: MrMarket.tsx turns each part into one mesh. Metres, in the cart's own frame: origin on the ground at
// the cart's centre, +x to his right of the cart (the price pan), +z toward the arrival camera, +y up.
// Few materials, so the batch joins them into a handful of draws; nothing here moves (still poses, decision 5).
import { CART_POSES, type CartPose, type ScaleTilt } from "./cartPoses";
import type { CartLook } from "./cartLogic";

export type Shape = "box" | "cylinder" | "sphere";
/** Materials, each a colour token (MrMarket.tsx maps them); `mist` is the see-through fog token. */
export type Material = "coat" | "skin" | "wood" | "slate" | "cloud" | "ball" | "mist";
export type Vec3 = readonly [number, number, number];

export interface Part {
  readonly id: string;
  readonly shape: Shape;
  /** box: [w, h, d]; cylinder: [radius, height, 0]; sphere: [radius, 0, 0]. */
  readonly size: Vec3;
  readonly at: Vec3;
  /** Euler angles, radians, XYZ order. */
  readonly turn: Vec3;
  readonly material: Material;
}

const ZERO: Vec3 = [0, 0, 0];
const part = (id: string, shape: Shape, size: Vec3, at: Vec3, material: Material, turn: Vec3 = ZERO): Part =>
  Object.freeze({ id, shape, size, at, turn, material });

// The cart: a box body on one axle, a handle, and the hanging scale on a post at its right end.
const BODY_H = 0.55;
const AXLE_Y = 0.35;
export const CART_TOP = AXLE_Y + BODY_H; // Giddy stands here
const POST_X = 0.55;
const BEAM_Y = 2.0;
const BEAM_HALF = 0.5;
const PAN_DROP = 0.3;
/** How far the beam turns: the lower pan is the heavier side (Gloomy and Glum tip to worth, Cheery and Giddy to price). */
export const TILT = 0.25;

/** The beam's turn about z for a scale tilt. Positive lifts the price end (+x), so the worth end (-x) sits lower. */
export function beamTurn(scale: ScaleTilt): number {
  return scale === "worth" ? TILT : scale === "price" ? -TILT : 0;
}

function cart(scale: ScaleTilt): Part[] {
  const t = beamTurn(scale);
  const end = (side: -1 | 1): Vec3 => [POST_X + side * BEAM_HALF * Math.cos(t), BEAM_Y + side * BEAM_HALF * Math.sin(t) - PAN_DROP, 0];
  return [
    part("cart-body", "box", [1.6, BODY_H, 1.0], [0, AXLE_Y + BODY_H / 2, 0], "wood"),
    part("cart-wheel-front", "cylinder", [AXLE_Y, 0.08, 0], [0, AXLE_Y, 0.54], "wood", [Math.PI / 2, 0, 0]),
    part("cart-wheel-back", "cylinder", [AXLE_Y, 0.08, 0], [0, AXLE_Y, -0.54], "wood", [Math.PI / 2, 0, 0]),
    part("cart-handle", "box", [0.9, 0.06, 0.06], [-1.2, 0.75, 0], "wood", [0, 0, -0.35]),
    part("scale-post", "box", [0.08, BEAM_Y - CART_TOP, 0.08], [POST_X, (BEAM_Y + CART_TOP) / 2, 0], "wood"),
    part("scale-beam", "box", [BEAM_HALF * 2, 0.05, 0.05], [POST_X, BEAM_Y, 0], "slate", [0, 0, t]),
    part("scale-pan-worth", "cylinder", [0.18, 0.04, 0], end(-1), "slate"),
    part("scale-pan-price", "cylinder", [0.18, 0.04, 0], end(1), "slate"),
  ];
}

const HIP_Y = 0.7;
/** A point on the upper body (relative to the hips) turned forward by the lean, about x. */
function lean([x, y, z]: Vec3, a: number): Vec3 {
  return [x, HIP_Y + y * Math.cos(a) - z * Math.sin(a), y * Math.sin(a) + z * Math.cos(a)];
}

const ARM_TURNS: Record<CartPose["arms"], { x: number; z: number }> = {
  down: { x: 0, z: 0.08 },
  pockets: { x: -0.35, z: -0.2 },
  akimbo: { x: 0, z: 0.75 },
  raised: { x: 0, z: 2.7 },
  folded: { x: -1.45, z: -0.55 },
};

function crier(p: CartPose): Part[] {
  const a = p.bodyLean;
  const arm = ARM_TURNS[p.arms];
  const shoulder = 0.62;
  const armLen = 0.6;
  const arms = ([-1, 1] as const).map((side) => {
    // The arm hangs from the shoulder; its centre sits half an arm along its own direction.
    const dx = Math.sin(arm.z) * side * (armLen / 2);
    const dy = -Math.cos(arm.z) * Math.cos(arm.x) * (armLen / 2);
    const dz = -Math.sin(arm.x) * (armLen / 2);
    return part(side < 0 ? "arm-left" : "arm-right", "box", [0.12, armLen, 0.12], lean([side * 0.34 + dx, shoulder + dy, dz], a), "coat", [a + arm.x, 0, side * arm.z]);
  });
  const head = lean([0, 0.98, 0], a);
  const out: Part[] = [
    part("leg-left", "cylinder", [0.1, HIP_Y, 0], [-0.12, HIP_Y / 2, 0], "coat"),
    part("leg-right", "cylinder", [0.1, HIP_Y, 0], [0.12, HIP_Y / 2, 0], "coat"),
    part("body", "cylinder", [0.28, 0.75, 0], lean([0, 0.375, 0], a), "coat", [a, 0, 0]),
    ...arms,
    part("head", "sphere", [0.22, 0, 0], head, "skin"),
    part("hat-brim", "cylinder", [0.3, 0.04, 0], [head[0], head[1] + 0.2, head[2]], "slate", [a + p.headDown, 0, 0]),
    part("hat-crown", "cylinder", [0.17, 0.22, 0], [head[0], head[1] + 0.32, head[2]], "slate", [a + p.headDown, 0, 0]),
  ];
  // The head's pitch shows as the face plate (nose and brow) moving down: a small box on the face.
  const face: Vec3 = [head[0], head[1] - 0.05 - p.headDown * 0.12, head[2] + 0.2];
  out.push(part("face", "box", [0.12, 0.06, 0.06], face, "skin", [p.headDown, 0, 0]));
  return out;
}

function props(p: CartPose, head: Vec3): Part[] {
  const out: Part[] = [];
  for (const prop of p.props) {
    if (prop === "rainCloud")
      out.push(
        part("cloud-1", "sphere", [0.25, 0, 0], [head[0] - 0.22, head[1] + 0.85, head[2]], "cloud"),
        part("cloud-2", "sphere", [0.3, 0, 0], [head[0] + 0.05, head[1] + 0.92, head[2]], "cloud"),
        part("cloud-3", "sphere", [0.22, 0, 0], [head[0] + 0.3, head[1] + 0.84, head[2]], "cloud"),
      );
    if (prop === "jugglingBalls")
      out.push(
        part("ball-1", "sphere", [0.1, 0, 0], [head[0] - 0.45, head[1] + 0.75, head[2]], "ball"),
        part("ball-2", "sphere", [0.1, 0, 0], [head[0], head[1] + 1.0, head[2]], "ball"),
        part("ball-3", "sphere", [0.1, 0, 0], [head[0] + 0.45, head[1] + 0.75, head[2]], "ball"),
      );
    if (prop === "whistleNote")
      out.push(
        part("note-head", "sphere", [0.12, 0, 0], [head[0] + 0.45, head[1] + 0.3, head[2] + 0.1], "slate"),
        part("note-stem", "box", [0.04, 0.38, 0.04], [head[0] + 0.55, head[1] + 0.48, head[2] + 0.1], "slate"),
      );
    if (prop === "mask") out.push(part("mask", "box", [0.5, 0.18, 0.1], [head[0], head[1] + 0.04, head[2] + 0.2], "slate"));
  }
  return out;
}

/** Where he stands: beside the cart, to its left and a step toward the camera; Giddy stands on top. */
export function crierSpot(p: CartPose): Vec3 {
  return p.onCart ? [-0.3, CART_TOP, 0] : [-1.1, 0, 0.35];
}

/** How far his cart's handle reaches west of the cart's centre, and he with it where he stands beside it. */
const HANDLE_END = 1.65;

/** The ground covered west of `edge` (the cart's own box): the handle, and Mr Market where he stands. In the cart's frame. */
export function besideCart(look: CartLook, edge: number): { readonly minX: number; readonly maxX: number; readonly minZ: number; readonly maxZ: number } | null {
  if (look === "unreachable" || edge >= HANDLE_END) return null;
  const pose = look === "empty" ? null : CART_POSES[look];
  const beside = pose !== null && !pose.hidden && !pose.onCart;
  return { minX: -HANDLE_END, maxX: -edge, minZ: -0.1, maxZ: beside ? crierSpot(pose)[2] + 0.3 : 0.1 };
}

const shift = (pt: Part, by: Vec3): Part => part(pt.id, pt.shape, pt.size, [pt.at[0] + by[0], pt.at[1] + by[1], pt.at[2] + by[2]], pt.material, pt.turn);

/** Every part for a look. `unreachable` draws only a mist patch: no cart, no mood (S101-AC15). `empty` is the cart alone. */
export function cartParts(look: CartLook): Part[] {
  if (look === "unreachable") return [part("mist-patch", "cylinder", [1.4, 0.05, 0], [0, 0.03, 0], "mist")];
  if (look === "empty") return cart("level");
  const p = CART_POSES[look];
  const out = cart(p.scale);
  if (p.props.includes("mistPan")) {
    const pan = out.find((x) => x.id === "scale-pan-worth")!;
    out.push(part("mist-pan", "sphere", [0.5, 0, 0], pan.at, "mist"));
  }
  if (p.hidden) {
    // Asleep: shutters across the cart's front with a "Back soon" board; he is behind them, not drawn (AC29).
    out.push(
      part("shutters", "box", [1.7, 1.1, 0.06], [0, CART_TOP + 0.55, 0.55], "wood"),
      part("back-soon-board", "box", [0.8, 0.3, 0.04], [0, CART_TOP + 0.6, 0.6], "slate"),
    );
    return out;
  }
  const spot = crierSpot(p);
  const body = crier(p).map((x) => shift(x, spot));
  const head = body.find((x) => x.id === "head")!.at;
  return [...out, ...body, ...props(p, head)];
}
