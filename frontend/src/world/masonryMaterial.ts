// Lays masonry.ts's pattern on the towers' own material (S317 plan decisions 1, 4 and 5): no picture, no draw, no
// triangle. Each tower carries two numbers, its row in the table and its windows; the pattern follows the piece's own axes,
// so a leaning crown's courses lean with it.
import { type BufferGeometry, Color, InstancedBufferAttribute, type WebGLProgramParametersWithUniforms } from "three";
import { colours } from "../engine/look/gameTokens";
import { MASONRY_GLSL } from "./masonry";

/** A piece's place and facing before any lean, kept for the pattern. Call it before the piece is turned. */
export function keepOwnAxes(g: BufferGeometry): BufferGeometry {
  g.setAttribute("ownPlace", g.getAttribute("position").clone());
  g.setAttribute("ownFacing", g.getAttribute("normal").clone());
  return g;
}

/** A batch's own copy of a piece, with room for each tower's two numbers. The batch disposes it. */
export function withMasonry(piece: BufferGeometry, count: number): BufferGeometry {
  const g = piece.clone();
  g.setAttribute("masonry", new InstancedBufferAttribute(new Float32Array(count * 2), 2));
  return g;
}

export function setMasonry(g: BufferGeometry, i: number, row: number, windows: number): void {
  g.getAttribute("masonry").setXY(i, row, windows);
}

const VERTEX_HEAD = `#include <common>
attribute vec3 ownPlace;
attribute vec3 ownFacing;
attribute vec2 masonry;
flat varying vec2 vMasonry;
flat varying vec3 vFacing;
varying vec3 vPlace;`;
const VERTEX_BODY = `#include <begin_vertex>
vMasonry = masonry;
vFacing = abs(ownFacing);
vPlace = ownPlace * vec3(length(instanceMatrix[0].xyz), length(instanceMatrix[1].xyz), length(instanceMatrix[2].xyz));
vPlace.y += instanceMatrix[3].y;`;
const FRAGMENT_HEAD = `#include <common>
flat varying vec2 vMasonry;
flat varying vec3 vFacing;
varying vec3 vPlace;
uniform vec3 windowFrame;
uniform vec3 windowSlit;
uniform vec3 windowLamp;
uniform float windowGlow;
float lit = 0.0;
${MASONRY_GLSL}`;
const FRAGMENT_BODY = `#include <color_fragment>
{
  bool flatTop = vFacing.y > 0.5;
  float across = vFacing.x > 0.5 ? vPlace.z : vPlace.x;
  float up = flatTop ? vPlace.z : vPlace.y;
  float dot_ = max(fwidth(across), fwidth(up));
  diffuseColor.rgb *= shadeAt(int(vMasonry.x + 0.5), across, up, dot_);
  if (!flatTop) {
    vec2 w = windowAt(vMasonry.y, across, up, dot_);
    diffuseColor.rgb = mix(mix(diffuseColor.rgb, windowFrame, w.x), windowSlit, w.y);
    lit = w.y * windowGlow;
  }
}`;

const FRAGMENT_GLOW = `#include <emissivemap_fragment>
totalEmissiveRadiance += windowLamp * lit;`;

/** How strongly every window glows (S318-AC4, plan decision 7): one number for all towers, so no window can say anything. */
export const WINDOW_GLOW = { value: 0 };

export const MASONRY_KEY = "masonry";
/** For a material's `onBeforeCompile`. */
export function layMasonry(shader: Pick<WebGLProgramParametersWithUniforms, "uniforms" | "vertexShader" | "fragmentShader">): void {
  shader.uniforms.windowFrame = { value: new Color(colours.windowFrame) };
  shader.uniforms.windowSlit = { value: new Color(colours.windowSlit) };
  shader.uniforms.windowLamp = { value: new Color(colours.windowLamp) };
  shader.uniforms.windowGlow = WINDOW_GLOW;
  shader.vertexShader = shader.vertexShader.replace("#include <common>", VERTEX_HEAD).replace("#include <begin_vertex>", VERTEX_BODY);
  shader.fragmentShader = shader.fragmentShader.replace("#include <common>", FRAGMENT_HEAD).replace("#include <color_fragment>", FRAGMENT_BODY).replace("#include <emissivemap_fragment>", FRAGMENT_GLOW);
}
