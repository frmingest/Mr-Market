// From Aladdin frontend/src/game3d/NodeClone.tsx (S303-T1, plan decision 3); shadows are now the caller's choice (T3).
import { useMemo } from "react";
import type { Object3D } from "three";

/** One clone of a named node from an already-loaded model, placed. Returns nothing if the node is missing. */
export default function NodeClone({
  source,
  name,
  scale,
  position = [0, 0, 0],
  rotation = [0, 0, 0],
  castShadow = false,
  receiveShadow = false,
}: {
  source: Object3D;
  name: string;
  scale: number;
  position?: [number, number, number];
  rotation?: [number, number, number];
  castShadow?: boolean;
  receiveShadow?: boolean;
}) {
  const obj = useMemo(() => {
    const n = source.getObjectByName(name);
    if (!n) return null;
    const c = n.clone(true);
    c.position.set(0, 0, 0);
    c.traverse((o) => {
      o.castShadow = castShadow;
      o.receiveShadow = receiveShadow;
    });
    return c;
  }, [source, name, castShadow, receiveShadow]);
  return obj ? <primitive object={obj} scale={scale} position={position} rotation={rotation} /> : null;
}
