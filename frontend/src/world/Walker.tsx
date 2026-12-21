// Holds the figure: reads the arrow keys, Shift to run (S310-AC1) and the view keys (S310-AC5, AC6), turns the wish by the view (S304-AC4),
// steps the pure mover, and draws the group between its steps (S310-AC12). Keys count and let go as in Aladdin (S310-AC9).
// Nothing is allocated in the frame callback: the vectors are made once.
import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import type { Group } from "three";
import {
  RELEASE_EVENTS,
  ignoreKeyDown,
  keyDown,
  keyIdOf,
  keysToVector,
  keyUp,
  newKeys,
  releaseAll,
  rotateWish,
  type Vec2,
} from "../engine/move/input";
import { releaseViewKeys, setViewKey } from "../engine/camera/view";
import { advanceMover, drawnPose, topSpeed, type Box } from "../engine/move/mover";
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
      if (ignoreKeyDown({ altKey: e.altKey, ctrlKey: e.ctrlKey, metaKey: e.metaKey, target: e.target as HTMLElement | null })) return;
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
    const hidden = () => {
      if (document.visibilityState === "hidden") drop();
    };
    window.addEventListener("keydown", down);
    window.addEventListener("keyup", up);
    for (const name of RELEASE_EVENTS) (name === "pointerlockchange" ? document : window).addEventListener(name, drop);
    document.addEventListener("visibilitychange", hidden);
    return () => {
      window.removeEventListener("keydown", down);
      window.removeEventListener("keyup", up);
      for (const name of RELEASE_EVENTS) (name === "pointerlockchange" ? document : window).removeEventListener(name, drop);
      document.removeEventListener("visibilitychange", hidden);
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
    advanceMover(m, wish.x, wish.z, delta, boxes, topSpeed(keys.run)); // Shift held runs (S310-AC1)
    speed.value = Math.hypot(m.vx, m.vz);
    const at = drawnPose(m, shared.drawn);
    const g = group.current;
    if (g) {
      g.position.x = at.x;
      g.position.z = at.z;
      g.rotation.y = at.heading;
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
