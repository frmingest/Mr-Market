// The towers, drawn from the pure layout (S302-AC1 to AC4, AC9; plan decision 4). One instanced mesh per look,
// so 30 towers cost one draw per look in use, not one per tower. Matrices are set once per layout, never per frame.
import { useLayoutEffect, useMemo, useRef } from "react";
import { Matrix4, type InstancedMesh } from "three";
import { colours } from "../engine/look/gameTokens";
import type { PlacedTower } from "./towerLayout";
import type { TowerLookToken } from "./towerLooks";

const FOG_OPACITY = 0.55;

function LookBatch({ look, towers, shadows }: { look: TowerLookToken; towers: readonly PlacedTower[]; shadows: boolean }) {
  const mesh = useRef<InstancedMesh>(null);
  const fog = look === "fog";
  useLayoutEffect(() => {
    const m = mesh.current;
    if (!m) return;
    const mat = new Matrix4();
    towers.forEach((t, i) => {
      mat.makeScale(t.side, t.height, t.side).setPosition(t.x, t.height / 2, t.z);
      m.setMatrixAt(i, mat);
    });
    m.count = towers.length;
    m.instanceMatrix.needsUpdate = true;
    m.computeBoundingSphere();
  }, [towers]);
  return (
    <instancedMesh
      ref={mesh}
      args={[undefined, undefined, towers.length]}
      castShadow={shadows && !fog}
      receiveShadow={shadows && !fog}
    >
      <boxGeometry args={[1, 1, 1]} />
      <meshStandardMaterial color={colours[look]} transparent={fog} opacity={fog ? FOG_OPACITY : 1} depthWrite={!fog} />
    </instancedMesh>
  );
}

export function Towers({ placed, shadows }: { placed: readonly PlacedTower[]; shadows: boolean }) {
  const batches = useMemo(() => {
    const by = new Map<TowerLookToken, PlacedTower[]>();
    for (const t of placed) by.set(t.look, [...(by.get(t.look) ?? []), t]);
    return [...by.entries()];
  }, [placed]);
  return (
    <>
      {batches.map(([look, towers]) => (
        // A new count is a new answer: remount the batch so the instance buffer is sized for it.
        <LookBatch key={`${look}-${towers.length}`} look={look} towers={towers} shadows={shadows} />
      ))}
    </>
  );
}
