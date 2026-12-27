// The yard's buildings, drawn from their part lists (S109 plan decision 10, S110 plan decision 7): one draw for everything solid and one for
// mist, whatever the number of stalls and books. No shadow, so the triangles count once. Rebuilt only when a fact changes.
import { useEffect, useMemo } from "react";
import { BufferAttribute, type BufferGeometry, CircleGeometry, Color, CylinderGeometry } from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { colours, type ColourToken } from "../engine/look/gameTokens";
import type { BuildingShape, Part, Veil } from "./marketParts";
import { mistGeometry, part } from "./Towers";
import { MIST_ALPHA } from "./towerShape";

const STAYS_OUT = { noBatch: true };

/** Every part in one geometry, its colour in the vertices; null when there is nothing to draw. */
export function solidGeometry(parts: readonly Part[]): BufferGeometry | null {
  if (parts.length === 0) return null;
  const pieces = parts.map(({ size: [w, h, d], at: [x, y, z], colour, tilt = 0, turn = 0, round }) =>
    (round ? roundPart(w, h, round, colour) : part(w, h, d, 0, -h / 2, 0, colour)).rotateX(tilt).rotateY(turn).translate(x, y + h / 2, z),
  );
  const joined = mergeGeometries(pieces);
  for (const p of pieces) p.dispose();
  return joined;
}

/** A tapered drum about its own middle, with the same attributes as a box part, so they join. */
function roundPart(w: number, h: number, round: { sides: number; top: number }, colour: ColourToken): BufferGeometry {
  const g = new CylinderGeometry((w / 2) * round.top, w / 2, h, round.sides).toNonIndexed();
  const c = new Color(colours[colour]);
  const n = g.getAttribute("position").count;
  const rgb = new Float32Array(n * 3);
  for (let i = 0; i < n; i += 1) rgb.set([c.r, c.g, c.b], i * 3);
  g.setAttribute("color", new BufferAttribute(rgb, 3));
  return g;
}

/** Mist's one geometry: the round puffs, and the flat veils, which fade to nothing at their rim. */
export function mistPieces({ mist, veils = [] }: Pick<BuildingShape, "mist" | "veils">): BufferGeometry | null {
  const pieces = [...(mist.length > 0 ? [mistGeometry(mist, MIST_ALPHA.cloud)] : []), ...veils.map(veilGeometry)];
  if (pieces.length === 0) return null;
  const joined = mergeGeometries(pieces);
  for (const p of pieces) p.dispose();
  return joined;
}

function veilGeometry({ x, y, z, w, h, turn = 0 }: Veil): BufferGeometry {
  const g = new CircleGeometry(0.5, 8);
  g.scale(w, h, 1).rotateY(turn).translate(x, y, z);
  const n = g.getAttribute("position").count;
  const rgba = new Float32Array(n * 4);
  for (let i = 0; i < n; i += 1) rgba.set([1, 1, 1, i === 0 ? 1 : 0], i * 4); // the first point is the middle
  g.setAttribute("color", new BufferAttribute(rgba, 4));
  return g;
}

function useOwned(make: () => BufferGeometry | null, shapes: unknown): BufferGeometry | null {
  const g = useMemo(make, [shapes]);
  useEffect(() => () => g?.dispose(), [g]);
  return g;
}

export function YardBuildings({ shapes }: { shapes: BuildingShape | null }) {
  const solid = useOwned(() => solidGeometry(shapes?.solid ?? []), shapes);
  const mist = useOwned(() => (shapes ? mistPieces(shapes) : null), shapes);
  return (
    <>
      {solid && (
        <mesh geometry={solid} receiveShadow userData={STAYS_OUT}>
          <meshStandardMaterial vertexColors flatShading roughness={0.9} />
        </mesh>
      )}
      {mist && (
        <mesh geometry={mist} userData={STAYS_OUT}>
          <meshStandardMaterial color={colours.fog} vertexColors roughness={0.9} transparent depthWrite={false} />
        </mesh>
      )}
    </>
  );
}
