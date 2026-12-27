// What each wall is built of (S317-AC1 to AC5; plan decisions 2, 5, 6 and 7). Pure, no three. One row per wall look says how
// its blocks, bricks or boards lie. The same rule stands here twice, in TypeScript and as shader text written from the same
// table, and e2e/scene/masonry.spec.ts holds the two together. It reads the wall word and the height, never a number about
// the company, and gives the same pattern for every tower of one word. Metres, on the tower's own axes, up from the ground.
import type { TowerLookToken } from "./towerLooks";
import { BAND, DOOR, MERLON, PLINTH, SHAFT_SIDE } from "./towerShape";

export interface Pattern {
  /** A block's length along its course and the course's height; an upright pattern's courses run up the wall. */
  readonly length: number;
  readonly course: number;
  /** Half a joint's width. */
  readonly joint: number;
  /** The joint's shade, and a missing board's, as a share of the wall's own colour: above 1 is paler. */
  readonly shade: number;
  /** How much one block's shade may differ from another's, as a share. */
  readonly vary: number;
  readonly upright: boolean;
  /** How far a board's edge wanders. */
  readonly wander: number;
  /** The share of boards that are gone. */
  readonly gaps: number;
}

const laid = (p: Partial<Pattern> & Pick<Pattern, "length" | "course" | "joint" | "shade" | "vary">): Pattern =>
  Object.freeze({ upright: false, wander: 0, gaps: 0, ...p });

/** Null draws nothing: a wall nobody has read is bare. */
export const PATTERNS: Readonly<Record<TowerLookToken, Pattern | null>> = Object.freeze({
  wallBasalt: laid({ length: 0.62, course: 0.42, joint: 0.02, shade: 2.4, vary: 0.5 }),
  wallGranite: laid({ length: 0.46, course: 0.28, joint: 0.015, shade: 0.6, vary: 0.3 }),
  wallBrick: laid({ length: 0.27, course: 0.125, joint: 0.01, shade: 1.55, vary: 0.4 }),
  wallTimber: laid({ length: 1.7, course: 0.2, joint: 0.01, shade: 0.5, vary: 0.3, upright: true }),
  wallRotted: laid({ length: 0.8, course: 0.22, joint: 0.025, shade: 0.3, vary: 1.4, upright: true, wander: 0.04, gaps: 0.14 }),
  wallNotApplicable: laid({ length: 0.7, course: 0.5, joint: 0.007, shade: 0.72, vary: 0.1 }),
  wallUnsurveyed: null,
});
const ORDER = Object.keys(PATTERNS) as readonly TowerLookToken[];

/** A window: the slit and its frame, half sizes; the first one's centre, and the step to the next. */
export const WINDOW = { slit: [0.075, 0.19], frame: [0.125, 0.25], first: 1.5, step: 1.15, clear: 0.1 } as const;

/** How many windows stand one above the other on a shaft of this height: as many as fit whole under the lowest band any
 * crown gives it, so the wall word never changes the count (S317-AC3). */
export function windowRows(height: number): number {
  const band = height - MERLON.height - BAND.height;
  const top = WINDOW.first + WINDOW.frame[1] + WINDOW.clear;
  return Number.isFinite(height) ? Math.max(0, Math.floor((band - top) / WINDOW.step + 1 + 1e-9)) : 0;
}

/** The two numbers a tower carries to the shader: its row in the table, and its windows (S317-AC2). */
export function masonryOf(t: { readonly look: TowerLookToken; readonly height: number }): { readonly row: number; readonly windows: number } {
  const known = PATTERNS[t.look] ?? null;
  return { row: ORDER.indexOf(known ? t.look : "wallUnsurveyed"), windows: known ? windowRows(t.height) : 0 };
}

const clamp01 = (n: number): number => Math.min(1, Math.max(0, n));
function smooth(from: number, to: number, n: number): number {
  const t = clamp01((n - from) / (to - from));
  return t * t * (3 - 2 * t);
}

/** A steady number from 0 to 1 for a course and a block, by whole-number steps a graphics card repeats exactly. */
export function steady(x: number, y: number): number {
  let h = (Math.imul(x, 374761393) + Math.imul(y, 668265263)) >>> 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177) >>> 0;
  return ((h ^ (h >>> 16)) & 0xffff) / 0xffff;
}

/** How strongly something `size` metres wide shows when a screen dot covers `dot` metres: nothing under half a dot (S317-AC5). */
export const showing = (size: number, dot: number): number => (dot <= 0 ? 1 : smooth(0.5, 1.5, size / dot));

/** The wall's shade at a point, as a share of its own colour. */
export function shadeAt(look: TowerLookToken, across: number, up: number, dot: number): number {
  const p = PATTERNS[look];
  if (!p) return 1;
  const along = p.upright ? up : across;
  const over = (p.upright ? across : up) + p.wander * Math.sin(along * 5);
  const row = Math.floor(over / p.course);
  const x = along / p.length + (row - 2 * Math.floor(row / 2)) * 0.5 + steady(row, 3) * 0.25;
  const y = over / p.course;
  const [fx, fy] = [x - Math.floor(x), y - Math.floor(y)];
  const edge = Math.min(Math.min(fx, 1 - fx) * p.length, Math.min(fy, 1 - fy) * p.course);
  const own = steady(Math.floor(x), row + 57);
  const soft = p.joint * 0.4 + dot * 0.5;
  const inJoint = (1 - smooth(p.joint - soft, p.joint + soft, edge)) * showing(p.joint * 2, dot);
  const seen = showing(p.course * 0.5, dot);
  const block = 1 + (own - 0.5) * p.vary * seen;
  const gone = own > 1 - p.gaps ? seen : 0;
  const stone = block + (p.shade - block) * gone;
  return stone + (p.shade - stone) * inJoint;
}

/** How much of a window's frame and of its slit covers a point of the shaft: `across` from the side's middle. */
export function windowAt(windows: number, across: number, up: number, dot: number): { readonly frame: number; readonly slit: number } {
  const n = Math.floor((up - WINDOW.first) / WINDOW.step + 0.5);
  if (n < 0 || n >= windows) return { frame: 0, slit: 0 };
  const dy = Math.abs(up - WINDOW.first - n * WINDOW.step);
  const cover = ([w, h]: readonly [number, number]) => {
    const out = Math.max(Math.abs(across) - w, dy - h);
    return (1 - smooth(-0.5 * dot - 1e-4, 0.5 * dot + 1e-4, out)) * showing(w * 2, dot);
  };
  return { frame: cover(WINDOW.frame), slit: cover(WINDOW.slit) };
}

/** The bounds a window keeps, for its test: over the door, inside the shaft's sides. */
export const WINDOW_BOUNDS = { over: PLINTH.height + DOOR.height, side: SHAFT_SIDE / 2 } as const;

const num = (n: number): string => (Number.isInteger(n) ? `${n}.0` : String(n));
const vec4s = (name: string, of: (p: Pattern) => readonly [number, number, number, number]): string =>
  `const vec4 ${name}[${ORDER.length}] = vec4[${ORDER.length}](${ORDER.map((l) => {
    const p = PATTERNS[l];
    return `vec4(${(p ? of(p) : [1, 1, 0, 1]).map(num).join(", ")})`;
  }).join(", ")});`;

/** The same rule as shader text (GLSL ES 3), its numbers written from the table above. */
export const MASONRY_GLSL = `
${vec4s("LAID", (p) => [p.length, p.course, p.joint, p.shade])}
${vec4s("BOARDS", (p) => [p.vary, p.upright ? 1 : 0, p.wander, p.gaps])}
float steady(int x, int y) {
  uint h = uint(x) * 374761393u + uint(y) * 668265263u;
  h = (h ^ (h >> 13)) * 1274126177u;
  return float((h ^ (h >> 16)) & 65535u) / 65535.0;
}
float showing(float size, float dot_) { return dot_ <= 0.0 ? 1.0 : smoothstep(0.5, 1.5, size / dot_); }
float shadeAt(int look, float across, float up, float dot_) {
  if (look == ${ORDER.indexOf("wallUnsurveyed")}) return 1.0;
  vec4 a = LAID[look];
  vec4 b = BOARDS[look];
  bool upright = b.y > 0.5;
  float along = upright ? up : across;
  float over = (upright ? across : up) + b.z * sin(along * 5.0);
  float row = floor(over / a.y);
  float x = along / a.x + (row - 2.0 * floor(row / 2.0)) * 0.5 + steady(int(row), 3) * 0.25;
  float fx = fract(x);
  float fy = fract(over / a.y);
  float edge = min(min(fx, 1.0 - fx) * a.x, min(fy, 1.0 - fy) * a.y);
  float own = steady(int(floor(x)), int(row) + 57);
  float soft_ = a.z * 0.4 + dot_ * 0.5;
  float inJoint = (1.0 - smoothstep(a.z - soft_, a.z + soft_, edge)) * showing(a.z * 2.0, dot_);
  float seen = showing(a.y * 0.5, dot_);
  float block = 1.0 + (own - 0.5) * b.x * seen;
  float stone = mix(block, a.w, own > 1.0 - b.w ? seen : 0.0);
  return mix(stone, a.w, inJoint);
}
float windowCover(vec2 half_, float across, float dy, float dot_) {
  float outside = max(abs(across) - half_.x, dy - half_.y);
  return (1.0 - smoothstep(-0.5 * dot_ - 0.0001, 0.5 * dot_ + 0.0001, outside)) * showing(half_.x * 2.0, dot_);
}
vec2 windowAt(float windows, float across, float up, float dot_) {
  float n = floor((up - ${num(WINDOW.first)}) / ${num(WINDOW.step)} + 0.5);
  if (n < 0.0 || n >= windows) return vec2(0.0);
  float dy = abs(up - ${num(WINDOW.first)} - n * ${num(WINDOW.step)});
  return vec2(windowCover(vec2(${WINDOW.frame.map(num).join(", ")}), across, dy, dot_), windowCover(vec2(${WINDOW.slit.map(num).join(", ")}), across, dy, dot_));
}
`;
