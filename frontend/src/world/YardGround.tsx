// The ground and the stones along its wall top (S307-AC5, AC6; plan decisions 5 and 7), drawn from yardLook.ts.
// Ground: one plane, coloured per vertex (two grass tones and the path), one draw. Wall stones: one instanced draw.
// Built once; nothing here changes with the town. The yard and a company's land draw it from their own plans.
import { useEffect, useLayoutEffect, useMemo, useRef } from "react";
import { BufferAttribute, Color, type InstancedMesh, Matrix4, PlaneGeometry } from "three";
import { colours } from "../engine/look/gameTokens";
import { grassShade, pathShade, WALL_STONE, wallStones, type YardShape } from "./yardLook";

/** Two vertices a metre, so the path's soft edge reads clean: 80 by 80 segments, 12,800 triangles. */
const SEGMENTS_PER_METRE = 2;

export function YardGround({ plan, shadows }: { plan: YardShape; shadows: boolean }) {
  const ground = useMemo(() => {
    const seg = Math.round(plan.size * SEGMENTS_PER_METRE);
    const g = new PlaneGeometry(plan.size, plan.size, seg, seg);
    g.rotateX(-Math.PI / 2);
    const pos = g.getAttribute("position");
    const rgb = new Float32Array(pos.count * 3);
    const light = new Color(colours.groundLight);
    const dark = new Color(colours.groundDark);
    const path = new Color(colours.groundPath);
    const c = new Color();
    for (let i = 0; i < pos.count; i += 1) {
      const x = pos.getX(i);
      const z = pos.getZ(i);
      c.copy(light).lerp(dark, grassShade(x, z)).lerp(path, pathShade(x, z, plan));
      rgb.set([c.r, c.g, c.b], i * 3);
    }
    g.setAttribute("color", new BufferAttribute(rgb, 3));
    return g;
  }, [plan]);
  useEffect(() => () => ground.dispose(), [ground]);
  const stones = useMemo(() => wallStones(plan), [plan]);
  const mesh = useRef<InstancedMesh>(null);
  useLayoutEffect(() => {
    const m = mesh.current;
    if (!m) return;
    const mat = new Matrix4();
    const y = plan.wall.height + WALL_STONE.height / 2;
    stones.forEach(([x, z], i) => m.setMatrixAt(i, mat.makeTranslation(x, y, z)));
    m.count = stones.length;
    m.instanceMatrix.needsUpdate = true;
    m.computeBoundingSphere();
  }, [stones, plan]);
  return (
    <>
      <mesh geometry={ground} receiveShadow>
        <meshStandardMaterial vertexColors roughness={1} />
      </mesh>
      {/* The stones take shadows but cast none: about 140 small pieces, and headless counts cannot price a shadow. */}
      <instancedMesh ref={mesh} args={[undefined, undefined, stones.length]} receiveShadow={shadows}>
        <boxGeometry args={[WALL_STONE.side, WALL_STONE.height, WALL_STONE.side]} />
        <meshStandardMaterial color={colours.yardStone} flatShading roughness={0.9} />
      </instancedMesh>
    </>
  );
}
