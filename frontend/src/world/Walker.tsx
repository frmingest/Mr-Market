// Holds the figure: reads the arrow keys, Shift to run (S306-AC1) and the view keys (S304-AC5, AC7), turns the wish by the view (S304-AC4),
// steps the pure mover, and puts the group where it says.
// Nothing is allocated in the frame callback: the vectors are made once.
import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import type { Group } from "three";
import { keyDown, keyIdOf, keysToVector, keyUp, newKeys, releaseAll, rotateWish, type Vec2 } from "../engine/move/input";
import { releaseViewKeys, setViewKey } from "../engine/camera/view";
import { advanceMover, topSpeed, type Box } from "../engine/move/mover";
import { colours } from "../engine/look/gameTokens";
import { Figure } from "./Figure";
import { Hero } from "./Hero";
import { ModelGuard } from "./ModelGuard";
import { shared } from "./hookBridge";

export function Walker({ boxes, blobShadow }: { boxes: readonly Box[]; blobShadow: boolean }) {
  const group = useRef<Group>(null);
  // Ground speed, read from the mover's velocity (S304 T2): exact, no lag, and a frame with no fixed step keeps it.
  const speed = useMemo(() => ({ value: 0 }), []);
  const keys = useMemo(() => newKeys(), []);
  const wish = useMemo<Vec2>(() => ({ x: 0, z: 0 }), []);

  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      if (e.altKey || e.ctrlKey || e.metaKey) return;
      if (keyDown(keys, keyIdOf(e.code, e.key))) e.preventDefault();
      else if (setViewKey(shared.viewKeys, e.code, true, (e.target as Element | null)?.tagName)) e.preventDefault();
    };
    const up = (e: KeyboardEvent) => {
      if (keyUp(keys, keyIdOf(e.code, e.key))) e.preventDefault();
      else if (setViewKey(shared.viewKeys, e.code, false)) e.preventDefault();
    };
    const drop = () => {
      releaseAll(keys);
      releaseViewKeys(shared.viewKeys);
    };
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
    rotateWish(wish, shared.view.yaw);
    advanceMover(m, wish.x, wish.z, delta, boxes, topSpeed(keys.run)); // Shift held runs (S306-AC1)
    speed.value = Math.hypot(m.vx, m.vz);
    const g = group.current;
    if (g) {
      g.position.x = m.x;
      g.position.z = m.z;
      g.rotation.y = m.heading;
    }
  });

  return (
    <group ref={group}>
      <ModelGuard group="hero" fallback={<Figure />}>
        <Hero castShadow={!blobShadow} speed={speed} />
      </ModelGuard>
      {blobShadow ? (
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.02, 0]}>
          <circleGeometry args={[0.55, 16]} />
          <meshBasicMaterial color={colours.outline} transparent opacity={0.3} depthWrite={false} />
        </mesh>
      ) : null}
    </group>
  );
}
