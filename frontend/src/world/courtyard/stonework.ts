// The courtyard's own stonework: the wall's courses and the paving (S319-AC2). Pure, no three. Metres. Scenery: it reads
// no fact. Its sizes are none of the towers' patterns (masonry.ts), at the yard's size or at twice it, and the wall's
// colour is no wall word's, so it is never taken for a company's wall. The shade is worked out in the shader, so it costs
// no draw and no triangle, and it gives way to its own average far off, so nothing shimmers.
export interface Laid {
  /** A stone's length along its row, and the row's height. */
  readonly length: number;
  readonly course: number;
  /** Half a joint's width. */
  readonly joint: number;
  /** The joint's shade as a share of the stone's colour. */
  readonly shade: number;
  /** How much one stone's shade may differ from another's, as a share. */
  readonly vary: number;
}

/** The round wall: eight rows to its 6 m, one to a stone on its top. */
export const WALL_COURSES: Laid = Object.freeze({ length: 2.2, course: 0.75, joint: 0.035, shade: 0.66, vary: 0.2 });
/** The paving inside: flat setts about a stride long. */
export const PAVING: Laid = Object.freeze({ length: 1.05, course: 0.7, joint: 0.045, shade: 0.68, vary: 0.26 });

const num = (n: number): string => (Number.isInteger(n) ? `${n}.0` : String(n));
const consts = (name: string, p: Laid): string => `const vec4 ${name} = vec4(${[p.length, p.course, p.joint, p.shade].map(num).join(", ")});
const float ${name}_VARY = ${num(p.vary)};`;

/** GLSL ES 3. `laidStone` gives the shade at a point as a share of the face's colour. */
export const STONE_GLSL = `
${consts("WALL", WALL_COURSES)}
${consts("PAVE", PAVING)}
float stoneHash(vec2 cell) {
  vec3 p = fract(vec3(cell.xyx) * 0.1031);
  p += dot(p, p.yzx + 33.33);
  return fract((p.x + p.y) * p.z);
}
float jointCover(float d, float half_, float size, float dot_) {
  float sharp = 1.0 - smoothstep(half_ - 0.6 * dot_, half_ + 0.6 * dot_, d);
  return mix(sharp, 2.0 * half_ / size, smoothstep(2.0 * half_, 7.0 * half_, dot_));
}
float laidStone(vec2 at, vec4 a, float vary) {
  vec2 dot_ = max(fwidth(at), vec2(0.0001));
  float row = floor(at.y / a.y);
  float x = at.x / a.x + 0.5 * mod(row, 2.0) + 0.25 * stoneHash(vec2(row, 7.0));
  float dx = min(fract(x), 1.0 - fract(x)) * a.x;
  float dy = min(fract(at.y / a.y), 1.0 - fract(at.y / a.y)) * a.y;
  float joint = 1.0 - (1.0 - jointCover(dx, a.z, a.x, dot_.x)) * (1.0 - jointCover(dy, a.z, a.y, dot_.y));
  float seen = 1.0 - smoothstep(0.2 * a.y, 0.6 * a.y, max(dot_.x, dot_.y));
  float stone = 1.0 + (stoneHash(vec2(floor(x), row)) - 0.5) * vary * seen;
  return stone * mix(1.0, a.w, joint);
}
`;
