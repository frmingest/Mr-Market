// The yard's buildings, drawn from their part lists (S109 plan decision 10): one draw for everything solid and one for
// mist, whatever the number of stalls. No shadow, so the triangles count once. Rebuilt only when a fact changes.
import { useEffect, useMemo } from "react";
import type { BufferGeometry } from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { colours } from "../engine/look/gameTokens";
import type { BuildingShape, Part } from "./marketParts";
import { mistGeometry, part } from "./Towers";
import { MIST_ALPHA } from "./towerShape";

const STAYS_OUT = { noBatch: true };

/** Every part in one geometry, its colour in the vertices; null when there is nothing to draw. */
export function solidGeometry(parts: readonly Part[]): BufferGeometry | null {
  if (parts.length === 0) return null;
  const pieces = parts.map(({ size: [w, h, d], at: [x, y, z], colour, tilt = 0 }) =>
    part(w, h, d, 0, -h / 2, 0, colour).rotateX(tilt).translate(x, y + h / 2, z),
  );
  const joined = mergeGeometries(pieces);
  for (const p of pieces) p.dispose();
  return joined;
}

function useOwned(make: () => BufferGeometry | null, shapes: unknown): BufferGeometry | null {
  const g = useMemo(make, [shapes]);
  useEffect(() => () => g?.dispose(), [g]);
  return g;
}

export function YardBuildings({ shapes }: { shapes: BuildingShape | null }) {
  const solid = useOwned(() => solidGeometry(shapes?.solid ?? []), shapes);
  const mist = useOwned(() => (shapes && shapes.mist.length > 0 ? mistGeometry(shapes.mist, MIST_ALPHA.cloud) : null), shapes);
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
