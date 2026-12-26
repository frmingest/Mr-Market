// The kinds of shape Mr Market and his cart are built from (S316 plan decision 1). Pure, no three: a part is plain data,
// and partGeometry.ts turns a list of them into one geometry. Metres, y up, z toward the arrival camera.
import type { ColourToken } from "../engine/look/gameTokens";

export type Vec3 = readonly [number, number, number];
export type Point = readonly [number, number];

export type Shape =
  | { readonly kind: "box"; readonly size: Vec3 }
  /** `around` and `up` are how finely it is cut. */
  | { readonly kind: "ball"; readonly r: number; readonly around: number; readonly up: number }
  | { readonly kind: "drum"; readonly top: number; readonly bottom: number; readonly height: number; readonly sides: number }
  /** A profile of [radius, height] points turned round the upright line. */
  | { readonly kind: "turned"; readonly profile: readonly Point[]; readonly sides: number }
  /** A rounded rod standing upright; `length` leaves out the two round ends. */
  | { readonly kind: "capsule"; readonly r: number; readonly length: number; readonly sides: number }
  /** A bent rod through the points. */
  | { readonly kind: "tube"; readonly through: readonly Vec3[]; readonly r: number; readonly steps: number; readonly sides: number }
  | { readonly kind: "ring"; readonly r: number; readonly thick: number; readonly sides: number; readonly steps: number }
  /** A flat cut-out: a start point, then curves as [bend x, bend y, end x, end y]. */
  | { readonly kind: "cutout"; readonly start: Point; readonly curves: readonly (readonly [number, number, number, number])[]; readonly depth: number };

/** One step up the figure: turned about a point, then moved. A hand takes the elbow's step, the shoulder's, the hips'. */
export interface Joint {
  readonly about?: Vec3;
  readonly turn?: Vec3;
  readonly move?: Vec3;
  readonly grow?: number;
}

/** Which drawing a part joins: the still cart, the man, what floats by him, or mist. One draw each. */
export type Layer = "cart" | "man" | "floating" | "mist";

export interface Part {
  readonly id: string;
  readonly shape: Shape;
  readonly at: Vec3;
  /** Euler angles, radians, XYZ order. */
  readonly turn: Vec3;
  readonly stretch: Vec3;
  readonly colour: ColourToken;
  readonly joints: readonly Joint[];
}

const ZERO: Vec3 = [0, 0, 0];
const ONE: Vec3 = [1, 1, 1];

export function part(id: string, shape: Shape, colour: ColourToken, at: Vec3 = ZERO, turn: Vec3 = ZERO, stretch: Vec3 = ONE): Part {
  return Object.freeze({ id, shape, at, turn, stretch, colour, joints: [] });
}

/** The parts, each carried through one more joint. */
export const carry = (parts: readonly Part[], joint: Joint): Part[] => parts.map((p) => Object.freeze({ ...p, joints: [...p.joints, joint] }));

export const box = (x: number, y: number, z: number): Shape => ({ kind: "box", size: [x, y, z] });
export const ball = (r: number, around = 8, up = 6): Shape => ({ kind: "ball", r, around, up });
export const drum = (top: number, bottom: number, height: number, sides = 8): Shape => ({ kind: "drum", top, bottom, height, sides });
export const turned = (profile: readonly Point[], sides = 12): Shape => ({ kind: "turned", profile, sides });
export const capsule = (r: number, length: number, sides = 8): Shape => ({ kind: "capsule", r, length, sides });
export const tube = (through: readonly Vec3[], r: number, steps: number, sides = 5): Shape => ({ kind: "tube", through, r, steps, sides });
