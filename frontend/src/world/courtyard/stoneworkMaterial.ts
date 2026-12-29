// Lays stonework.ts on the courtyard's own materials: courses on the wall, by each vertex's place along and up its
// block, and paving on the ground inside the cobbles' radius, by its place on the ground.
import { BufferAttribute, type BufferGeometry, type WebGLProgramParametersWithUniforms } from "three";
import { courtyardPlan } from "../../places/courtyard/plan";
import { STONE_GLSL } from "./stonework";

type Shader = Pick<WebGLProgramParametersWithUniforms, "vertexShader" | "fragmentShader">;

/** Each vertex's place on its block's face, for the courses: along it and up it. Call it before the block is turned;
 * `lift` is how high its bottom will stand and `shift` keeps one block's stones from repeating the next's. */
export function keepStonePlace(g: BufferGeometry, lift: number, shift: number): BufferGeometry {
  const at = g.getAttribute("position");
  const n = g.getAttribute("normal");
  const stone = new Float32Array(at.count * 2);
  for (let i = 0; i < at.count; i += 1) {
    const end = Math.abs(n.getX(i)) > 0.5;
    const top = Math.abs(n.getY(i)) > 0.5;
    stone.set([shift + (end ? at.getZ(i) : at.getX(i)), top ? at.getZ(i) : at.getY(i) + lift], i * 2);
  }
  g.setAttribute("stone", new BufferAttribute(stone, 2));
  return g;
}

function lay(shader: Shader, declare: string, place: string, shade: string): void {
  shader.vertexShader = shader.vertexShader
    .replace("#include <common>", `#include <common>\n${declare}\nvarying vec2 vStone;`)
    .replace("#include <begin_vertex>", `#include <begin_vertex>\nvStone = ${place};`);
  shader.fragmentShader = shader.fragmentShader
    .replace("#include <common>", `#include <common>\nvarying vec2 vStone;\n${STONE_GLSL}`)
    .replace("#include <color_fragment>", `#include <color_fragment>\n${shade}`);
}

export const WALL_STONEWORK = {
  onBeforeCompile: (shader: Shader) => lay(shader, "attribute vec2 stone;", "stone", "diffuseColor.rgb *= laidStone(vStone, WALL, WALL_VARY);"),
  customProgramCacheKey: () => "courtyard-wall",
};

/** The ground's mesh stands at the origin, so its own x and z are the ground's. */
export const PAVED_GROUND = {
  onBeforeCompile: (shader: Shader) =>
    lay(shader, "", "position.xz", `float paved = laidStone(vStone, PAVE, PAVE_VARY);\nif (length(vStone) < ${courtyardPlan.cobbleRadius.toExponential()}) diffuseColor.rgb *= paved;`),
  customProgramCacheKey: () => "courtyard-paving",
};
