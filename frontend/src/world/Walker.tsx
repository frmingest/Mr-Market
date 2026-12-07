// Holds the figure: reads the arrow keys, steps the pure mover, and puts the group where it says.
// Nothing is allocated in the frame callback: the vectors are made once.
import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import type { Group } from "three";
import { keyDown, keysToVector, keyUp, newKeys, releaseAll, type Vec2 } from "../engine/move/input";
import { advanceMover, type Box } from "../engine/move/mover";
import { colours } from "../engine/look/gameTokens";
import { Figure } from "./Figure";
import { shared } from "./hookBridge";

export function Walker({ boxes, blobShadow }: { boxes: readonly Box[]; blobShadow: boolean }) {
  const group = useRef<Group>(null);
  const keys = useMemo(() => newKeys(), []);
  const wish = useMemo<Vec2>(() => ({ x: 0, z: 0 }), []);

  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      if (e.altKey || e.ctrlKey || e.metaKey) return;
      if (keyDown(keys, e.code.startsWith("Key") ? e.code : e.key)) e.preventDefault();
    };
    const up = (e: KeyboardEvent) => {
      if (keyUp(keys, e.code.startsWith("Key") ? e.code : e.key)) e.preventDefault();
    };
    const drop = () => releaseAll(keys);
    window.addEventListener("keydown", down);
    window.addEventListener("keyup", up);
    window.addEventListener("blur", drop);
    return () => {
      window.removeEventListener("keydown", down);
      window.removeEventListener("keyup", up);
      window.removeEventListener("blur", drop);
      drop();
    };
  }, [keys]);

  useFrame((_, delta) => {
    const m = shared.mover;
    keysToVector(keys, wish);
    const st = shared.stick;
    if (st.x !== 0 || st.z !== 0) {
      wish.x = st.x;
      wish.z = st.z;
    }
    advanceMover(m, wish.x, wish.z, delta, boxes);
    const g = group.current;
    if (g) {
      g.position.x = m.x;
      g.position.z = m.z;
      g.rotation.y = m.heading;
    }
  });

  return (
    <group ref={group}>
      <Figure />
      {blobShadow ? (
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.02, 0]}>
          <circleGeometry args={[0.55, 16]} />
          <meshBasicMaterial color={colours.outline} transparent opacity={0.3} depthWrite={false} />
        </mesh>
      ) : null}
    </group>
  );
}
