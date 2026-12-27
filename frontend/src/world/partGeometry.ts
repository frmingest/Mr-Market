// Turns a list of parts into one geometry, the colours in its corners (S316 plan decision 2), so a whole figure is one
// draw. The pieces are freed once joined; the caller owns the result.
import { BoxGeometry, BufferAttribute, type BufferGeometry, CapsuleGeometry, CatmullRomCurve3, Color, CylinderGeometry, Euler, ExtrudeGeometry, LatheGeometry, Matrix4, Quaternion, Shape as Outline, SphereGeometry, TorusGeometry, TubeGeometry, Vector2, Vector3 } from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { colours } from "../engine/look/gameTokens";
import type { Joint, Part, Shape, Vec3 } from "./cartShapes";

function solid(s: Shape): BufferGeometry {
  switch (s.kind) {
    case "box":
      return new BoxGeometry(...s.size);
    case "ball":
      return new SphereGeometry(s.r, s.around, s.up);
    case "drum":
      return new CylinderGeometry(s.top, s.bottom, s.height, s.sides);
    case "turned":
      return new LatheGeometry(s.profile.map(([r, y]) => new Vector2(r, y)), s.sides);
    case "capsule":
      return new CapsuleGeometry(s.r, s.length, 2, s.sides);
    case "tube":
      return new TubeGeometry(new CatmullRomCurve3(s.through.map((p) => new Vector3(...p))), s.steps, s.r, s.sides);
    case "ring":
      return new TorusGeometry(s.r, s.thick, s.sides, s.steps);
    case "cutout": {
      const outline = new Outline();
      outline.moveTo(...s.start);
      for (const c of s.curves) outline.quadraticCurveTo(...c);
      return new ExtrudeGeometry(outline, { depth: s.depth, bevelEnabled: false, curveSegments: 4 });
    }
  }
}

const place = (at: Vec3, turn: Vec3, stretch: Vec3): Matrix4 =>
  new Matrix4().compose(new Vector3(...at), new Quaternion().setFromEuler(new Euler(...turn)), new Vector3(...stretch));

function jointMatrix({ about = [0, 0, 0], turn = [0, 0, 0], move = [0, 0, 0], grow = 1 }: Joint): Matrix4 {
  const at: Vec3 = [about[0] + move[0], about[1] + move[1], about[2] + move[2]];
  return place(at, turn, [grow, grow, grow]).multiply(new Matrix4().makeTranslation(-about[0], -about[1], -about[2]));
}

function piece(p: Part): BufferGeometry {
  const made = solid(p.shape);
  const g = made.index ? made.toNonIndexed() : made;
  if (g !== made) made.dispose();
  g.applyMatrix4(place(p.at, p.turn, p.stretch));
  for (const j of p.joints) g.applyMatrix4(jointMatrix(j));
  const c = new Color(colours[p.colour]);
  const n = g.getAttribute("position").count;
  const rgb = new Float32Array(n * 3);
  for (let i = 0; i < n; i += 1) rgb.set([c.r, c.g, c.b], i * 3);
  g.setAttribute("color", new BufferAttribute(rgb, 3));
  g.deleteAttribute("uv");
  return g;
}

/** Every part as one geometry; null when there is none. */
export function partGeometry(parts: readonly Part[]): BufferGeometry | null {
  if (parts.length === 0) return null;
  const pieces = parts.map(piece);
  const joined = mergeGeometries(pieces);
  for (const g of pieces) g.dispose();
  joined.clearGroups();
  return joined;
}

export const triangleCount = (g: BufferGeometry | null): number => (g ? g.getAttribute("position").count / 3 : 0);
