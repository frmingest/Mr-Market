// Mr Market's cart, his scale and what floats by him as parts, per look (S101-AC1, AC2; S316-AC3, AC4; plan decisions 1 and
// 2). Pure, no three: partGeometry.ts draws each layer as one piece. Metres, in the cart's own frame: origin on the
// ground at the cart's centre, +x to his right of the cart (the price pan), +z toward the arrival camera, +y up.
import type { CartLook } from "./cartLogic";
import { CART_POSES, type CartPose, type ScaleTilt } from "./cartPoses";
import { ball, box, carry, drum, type Layer, part, type Part, turned, tube, type Vec3 } from "./cartShapes";
import { crierParts } from "./crierParts";

/** The deck, where Giddy stands. */
export const CART_TOP = 0.92;
const HALF = { x: 0.88, z: 0.48 } as const;
const AXLE = 0.45;
const POST_X = 0.55;
const BEAM_Y = 1.98;
const BEAM_HALF = 0.6;
const PAN_DROP = 0.44;
/** How far the beam turns: the lower pan is the heavier side (Gloomy and Glum tip to worth, Cheery and Giddy to price). */
export const TILT = 0.25;

/** The beam's turn about z for a scale tilt. Positive lifts the price end (+x), so the worth end (-x) sits lower. */
export function beamTurn(scale: ScaleTilt): number {
  return scale === "worth" ? TILT : scale === "price" ? -TILT : 0;
}

function scaleParts(tilt: ScaleTilt): Part[] {
  const t = beamTurn(tilt);
  const pans = ([["worth", -1], ["price", 1]] as const).flatMap(([name, s]) => {
    const [x, y] = [POST_X + s * BEAM_HALF * Math.cos(t), BEAM_Y + s * BEAM_HALF * Math.sin(t)];
    const strings = [0, 2.1, 4.2].map((a, i) =>
      part(`scale-string-${name}-${i}`, tube([[x, y, 0], [x + Math.sin(a) * 0.2, y - PAN_DROP, Math.cos(a) * 0.2]], 0.01, 1, 3), "slate"),
    );
    return [
      ...strings,
      part(`scale-pan-${name}`, turned([[0, -0.07], [0.15, -0.05], [0.24, 0.01], [0, -0.04]], 8), "brass", [x, y - PAN_DROP, 0]),
      name === "worth"
        ? part("weight-worth", box(0.19, 0.13, 0.13), "chalkMark", [x, y - PAN_DROP + 0.02, 0], [0, 0.4, 0])
        : part("weight-price", ball(0.1, 6, 5), "slate", [x, y - PAN_DROP + 0.04, 0]),
    ];
  });
  return [
    part("scale-foot", drum(0.2, 0.24, 0.06, 8), "brass", [POST_X, CART_TOP + 0.03, 0]),
    part("scale-post", drum(0.035, 0.05, BEAM_Y - CART_TOP, 6), "brass", [POST_X, (BEAM_Y + CART_TOP) / 2, 0]),
    part("scale-knob", ball(0.075, 6, 4), "brass", [POST_X, BEAM_Y + 0.07, 0]),
    part("scale-beam", box(BEAM_HALF * 2 + 0.06, 0.055, 0.055), "brass", [POST_X, BEAM_Y, 0], [0, 0, t]),
    ...pans,
  ];
}

const wheel = (name: string, z: number): Part[] => [
  part(`cart-wheel-${name}`, { kind: "ring", r: 0.4, thick: 0.05, sides: 4, steps: 11 }, "woodDark", [0, AXLE, z]),
  part(`cart-hub-${name}`, drum(0.09, 0.09, 0.14, 6), "brass", [0, AXLE, z], [Math.PI / 2, 0, 0]),
  ...[0, 1, 2, 3].map((i) => part(`cart-spoke-${name}-${i}`, box(0.76, 0.05, 0.05), "woodLight", [0, AXLE, z], [0, 0, (i * Math.PI) / 4])),
];

/** Chalk strokes on a slate: marks, never letters or digits. `lean` is the board's own turn. */
const chalk = (id: string, at: Vec3, widths: readonly number[], gap: number, lean: Vec3): Part[] =>
  widths.map((w, i) => part(`${id}-${i}`, box(w, 0.03, 0.01), "chalkMark", [at[0], at[1] + ((widths.length - 1) / 2 - i) * gap, at[2]], lean));

function cart(tilt: ScaleTilt): Part[] {
  return [
    ...[0, 1, 2].flatMap((i) => {
      const [y, colour] = [0.58 + i * 0.16, i === 1 ? "woodLight" : "cartWood"] as const;
      return [
        ...[-1, 1].map((s) => part(`cart-side-${s}-${i}`, box(1.8, 0.15, 0.05), colour, [0, y, s * HALF.z])),
        ...[-1, 1].map((s) => part(`cart-end-${s}-${i}`, box(0.05, 0.15, 0.94), colour, [s * HALF.x, y, 0])),
      ];
    }),
    ...[-1, 1].flatMap((x) => [-1, 1].map((z) => part(`cart-corner-${x}-${z}`, box(0.1, 0.56, 0.1), "woodDark", [x * HALF.x, 0.74, z * HALF.z]))),
    part("cart-body", box(1.8, 0.05, 0.94), "woodDark", [0, 0.52, 0]),
    part("cart-deck", box(1.72, 0.04, 0.92), "crierVest", [0, CART_TOP - 0.02, 0]),
    ...wheel("front", 0.6),
    ...wheel("back", -0.6),
    part("cart-axle", drum(0.04, 0.04, 1.3, 5), "woodDark", [0, AXLE, 0], [Math.PI / 2, 0, 0]),
    ...[-1, 1].map((s) => part(`cart-handle-${s}`, box(0.76, 0.06, 0.06), "cartWood", [-1.24, 0.6, s * 0.36], [0, 0, 0.12])),
    part("cart-handle-bar", drum(0.03, 0.03, 0.8, 5), "woodDark", [-1.61, 0.555, 0], [Math.PI / 2, 0, 0]),
    part("cart-prop", box(0.06, 0.5, 0.06), "woodDark", [0.78, 0.27, 0]),
    part("slate-frame", box(0.66, 0.42, 0.04), "woodLight", [-0.42, 0.78, 0.55], [-0.12, 0, 0]),
    part("slate", box(0.56, 0.32, 0.03), "slate", [-0.42, 0.78, 0.575], [-0.12, 0, 0]),
    ...carry(chalk("chalk", [0, 0, 0.018], [0.36, 0.27, 0.18], 0.075, [0, 0, 0]), { turn: [-0.12, 0, 0], move: [-0.42, 0.78, 0.575] }),
    ...scaleParts(tilt),
  ];
}

/** Asleep: shutters across the cart's front with a "Back soon" board; he is behind them, not drawn (S101-AC29). */
function shutters(): Part[] {
  const lean: Vec3 = [0, 0, -0.06];
  return [
    ...[0, 1, 2, 3, 4, 5].map((i) => part(`shutters-${i}`, box(1.76, 0.17, 0.05), i % 2 ? "woodLight" : "cartWood", [0, 1 + i * 0.175, 0.5], [0.12, 0, 0])),
    part("back-soon-board", box(0.9, 0.34, 0.05), "slate", [0, 1.45, 0.58], lean),
    ...chalk("back-soon-chalk", [0, 1.45, 0.61], [0.6, 0.4], 0.1, lean),
  ];
}

/** Where he stands: beside the cart, to its left and a step toward the camera (S316-AC6); Giddy stands on top. */
export function crierSpot(p: CartPose): Vec3 {
  return p.onCart ? [-0.5, CART_TOP, 0] : [-1.15, 0, 0.75];
}
/** Beside the cart he is turned a little to the path. */
export const crierTurn = (p: CartPose): number => (p.onCart ? 0 : -0.25);

/** Where he stands for a look and which way he faces, in the cart's frame; the cart's middle where he is not drawn. */
export function crierStance(look: CartLook | null): { readonly spot: Vec3; readonly turn: number } {
  if (look === null || look === "empty" || look === "unreachable") return { spot: [0, 0, 0], turn: 0 };
  return { spot: crierSpot(CART_POSES[look]), turn: crierTurn(CART_POSES[look]) };
}

/** What floats by him, in his own frame. */
function floating(p: CartPose): Part[] {
  return p.props.flatMap((prop): Part[] => {
    if (prop === "rainCloud")
      return [
        ...([[-0.3, 0, 0, 0.24], [0, 0.1, 0, 0.32], [0.32, 0.02, 0, 0.23], [0.1, -0.03, 0.15, 0.22]] as const).map(([x, y, z, r], i) =>
          part(`cloud-${i + 1}`, ball(r, 7, 5), "rainCloud", [x, 2.55 + y, z + 0.25], [0, 0, 0], [1, 0.75, 1]),
        ),
        ...[-0.25, -0.05, 0.15, 0.32].map((x, i) => part(`drop-${i + 1}`, ball(0.035, 4, 3), "jugglingBall", [x, 2.12 + (i % 2) * 0.13, 0.4], [0, 0, 0], [0.7, 1.8, 0.7])),
      ];
    if (prop === "jugglingBalls")
      return ([[-0.5, 2.2, "jugglingBall"], [0, 2.45, "crierCoat"], [0.5, 2.2, "crierTrim"]] as const).map(([x, y, colour], i) => part(`ball-${i + 1}`, ball(0.11, 7, 5), colour, [x, y, 0.1]));
    if (prop === "whistleNote")
      return ([[0.62, 1.72, 0.9], [0.84, 2.02, 0.7]] as const).flatMap(([x, y, s], i) => [
        part(`note-head-${i}`, ball(0.1), "slate", [x, y, 0.2], [0, 0, 0.4], [1.15 * s, 0.85 * s, 0.6 * s]),
        part(`note-stem-${i}`, box(0.03 * s, 0.36 * s, 0.03), "slate", [x + 0.085 * s, y + 0.18 * s, 0.2]),
        part(`note-flag-${i}`, box(0.13 * s, 0.05 * s, 0.03), "slate", [x + 0.14 * s, y + 0.33 * s, 0.2], [0, 0, -0.5]),
      ]);
    return [];
  });
}

/** Every part of a look, by layer. `man` and `floating` are in his own frame: feet at crierSpot, turned by crierTurn. */
export type CartLayers = Readonly<Record<Layer, readonly Part[]>>;

/** `unreachable` draws only a mist patch: no cart, no mood (S101-AC15). `empty` is the cart alone. */
export function cartLayers(look: CartLook): CartLayers {
  const none: readonly Part[] = [];
  if (look === "unreachable") return { cart: none, man: none, floating: none, mist: [part("mist-patch", drum(1.4, 1.4, 0.05, 16), "fog", [0, 0.03, 0])] };
  if (look === "empty") return { cart: cart("level"), man: none, floating: none, mist: none };
  const p = CART_POSES[look];
  const parts = [...cart(p.scale), ...(p.hidden ? shutters() : [])];
  const pan = parts.find((x) => x.id === "scale-pan-worth")!;
  return {
    cart: parts,
    man: p.hidden ? none : crierParts(p),
    floating: p.hidden ? none : floating(p),
    mist: p.props.includes("mistPan") ? [part("mist-pan", ball(0.42), "fog", pan.at)] : none,
  };
}

/** Every part of a look in the cart's frame, for measuring. */
export function cartParts(look: CartLook): Part[] {
  const l = cartLayers(look);
  const { spot, turn } = crierStance(look);
  const his = carry([...l.man, ...l.floating], { turn: [0, turn, 0], move: spot });
  return [...l.cart, ...his, ...l.mist];
}

interface Ground {
  readonly minX: number;
  readonly maxX: number;
  readonly minZ: number;
  readonly maxZ: number;
}

/** How far his cart's handles reach west of the cart's centre. */
const HANDLE_END = 1.65;
/** Half the handles' width across, outer edge to outer edge. */
const HANDLE_SIDE = 0.39;
/** Half his coat's width at the hem. */
const HEM = 0.42;

/** The ground he himself covers beside the cart, in its frame, so the hero does not walk into his coat; null where he is
 * on the cart or not drawn. It leaves the path's middle free (S316-AC6). */
export function hisGround(look: CartLook): Ground | null {
  if (look === "empty" || look === "unreachable" || CART_POSES[look].hidden || CART_POSES[look].onCart) return null;
  const [x, , z] = crierSpot(CART_POSES[look]);
  return { minX: x - HEM, maxX: x + HEM, minZ: z - HEM, maxZ: z + HEM };
}

/** What the hero walks round in the yard, for the cart's plan box: the cart, and him where he stands beside it. */
export function cartBoxes(look: CartLook | null, c: { readonly x: number; readonly z: number; readonly w: number; readonly d: number }): Ground[] {
  if (look === null || look === "unreachable") return [];
  const his = hisGround(look);
  const cartBox = { minX: c.x - c.w / 2, maxX: c.x + c.w / 2, minZ: c.z - c.d / 2, maxZ: c.z + c.d / 2 };
  return his ? [cartBox, { minX: c.x + his.minX, maxX: c.x + his.maxX, minZ: c.z + his.minZ, maxZ: c.z + his.maxZ }] : [cartBox];
}

/** The ground covered west of `edge` (the cart's own box): the handles, and Mr Market where he stands. In the cart's frame. */
export function besideCart(look: CartLook, edge: number): Ground | null {
  if (look === "unreachable" || edge >= HANDLE_END) return null;
  return { minX: -HANDLE_END, maxX: -edge, minZ: -HANDLE_SIDE, maxZ: hisGround(look)?.maxZ ?? HANDLE_SIDE };
}
