// The ravens and the returns rings (S112-AC5, AC10; plan decision 10): every face of every tower's mark in one mesh
// with its colours in the vertices, so the whole lot is one draw. Built again only when the marks change (3D rule
// 22). It casts no shadow, so a desktop pays no second draw. The shapes come from markParts.ts.
import { useCallback, useEffect, useMemo } from "react";
import { BufferGeometry, Color, Float32BufferAttribute } from "three";
import { colours } from "../engine/look/gameTokens";
import { shared } from "./hookBridge";
import { markCounts, markFaces, type Mark } from "./markParts";

const STAYS_OUT = { noBatch: true };
/** The two triangles of a four-cornered face. */
const CORNERS = [0, 1, 2, 0, 2, 3] as const;

export function marksGeometry(marks: readonly Mark[]): BufferGeometry {
  const position: number[] = [];
  const color: number[] = [];
  const c = new Color();
  for (const face of marks.flatMap(markFaces)) {
    for (const i of CORNERS) {
      position.push(...face.points[i]);
      c.set(colours[i < 2 ? (face.inner ?? face.colour) : face.colour]);
      color.push(c.r, c.g, c.b);
    }
  }
  const g = new BufferGeometry();
  g.setAttribute("position", new Float32BufferAttribute(position, 3));
  g.setAttribute("color", new Float32BufferAttribute(color, 3));
  g.computeVertexNormals(); // no vertex is shared, so each face is flat
  g.computeBoundingSphere();
  return g;
}

export function TowerMarks({ marks, shadows }: { marks: readonly Mark[]; shadows: boolean }) {
  const geometry = useMemo(() => marksGeometry(marks), [marks]);
  useEffect(() => () => geometry.dispose(), [geometry]);
  // The test hook's counts come from the mesh that is in the scene: set as it mounts, cleared as it goes (S112-AC5).
  const mounted = useCallback((mesh: unknown) => void (shared.marks = mesh ? markCounts(marks) : null), [marks]);
  if (geometry.getAttribute("position").count === 0) return null;
  return (
    <mesh ref={mounted} geometry={geometry} receiveShadow={shadows} userData={STAYS_OUT}>
      <meshStandardMaterial vertexColors roughness={0.9} />
    </mesh>
  );
}
