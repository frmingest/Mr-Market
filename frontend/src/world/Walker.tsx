// Holds the figure: reads the arrow keys, Shift to run (S310-AC1), Space to jump (S311) and the view keys (S310-AC5, AC6), turns the wish by the view (S304-AC4),
// steps the pure mover, and draws the group between its steps (S310-AC12). Keys count and let go as in Aladdin (S310-AC9).
// It says when to the sound (S315-AC10): outdoors while it stands, a step for the ground covered, a landing.
// Nothing is allocated in the frame callback: the vectors are made once. A cue allocates only while sound is on, in engine/sound.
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
  ownsSpace,
  releaseAll,
  rotateWish,
  type Vec2,
} from "../engine/move/input";
import { releaseViewKeys, setViewKey } from "../engine/camera/view";
import { advanceMover, drawnPose, land, topSpeed } from "../engine/move/mover";
import type { Solid } from "../engine/move/solids";
import { colours } from "../engine/look/gameTokens";
import { cue, outdoors } from "../engine/sound/bus";
import { newStrides, resetStrides, stride } from "../engine/sound/strides";
import { Figure } from "./Figure";
import { Hero } from "./Hero";
import { ModelGuard } from "./ModelGuard";
import { shared } from "./hookBridge";
import { pathShade, type Underfoot } from "./yardLook";

export function Walker({ boxes, blobShadow, path }: { boxes: readonly Solid[]; blobShadow: boolean; /** What sounds of stone under his feet: the yard's path, or the courtyard's cobbles and road; without it every step is grass (a land). */ path?: Underfoot }) {
  const group = useRef<Group>(null);
  /** The hero alone: a jump lifts it and leaves the blob shadow on the ground (S311-AC5). */
  const lifted = useRef<Group>(null);
  // Ground speed, read from the mover's velocity (S304 T2): exact, no lag, and a frame with no fixed step keeps it.
  const speed = useMemo(() => ({ value: 0 }), []);
  const keys = useMemo(() => newKeys(), []);
  const wish = useMemo<Vec2>(() => ({ x: 0, z: 0 }), []);
  const strides = useMemo(() => newStrides(), []);

  // The wind blows while a walker stands; the Plain view has none (S315-AC10).
  useEffect(() => {
    outdoors(true);
    return () => outdoors(false);
  }, []);

  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      if (shared.formOpen || shared.moving) return; // no key walks, jumps or turns the view behind a form (S104-AC10) or a move
      if (ignoreKeyDown({ altKey: e.altKey, ctrlKey: e.ctrlKey, metaKey: e.metaKey, target: e.target as HTMLElement | null })) return;
      if (e.code === "Space" && ownsSpace(e.target as Element | null)) return; // a focused button or card keeps it (S311-AC4)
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
      land(shared.mover); // the Plain view never leaves the hero in the air (S311-AC7)
    };
  }, [keys]);

  useFrame((_, delta) => {
    const m = shared.mover;
    if (shared.formOpen || shared.moving) {
      // A key held when the form opened, or the move began, counts as let go.
      releaseAll(keys);
      releaseViewKeys(shared.viewKeys);
    }
    keysToVector(keys, wish);
    const st = shared.stick;
    if (st.x !== 0 || st.z !== 0) {
      wish.x = st.x;
      wish.z = st.z;
    }
    rotateWish(wish, shared.view.yaw);
    // Shift held runs (S310-AC1); Space held or tapped jumps, and a step uses the tap up (S311-AC2).
    const steps = advanceMover(m, wish.x, wish.z, delta, boxes, topSpeed(keys.run), keys.jump, keys.jumpTap);
    if (steps > 0) keys.jumpTap = false;
    speed.value = Math.hypot(m.vx, m.vz);
    const at = drawnPose(m, shared.drawn);
    const g = group.current;
    if (g) {
      g.position.x = at.x;
      g.position.z = at.z;
      g.rotation.y = at.heading;
      g.visible = !shared.heroHidden; // the camera came in to his head (S310-AC13)
    }
    if (lifted.current) lifted.current.position.y = at.y;
    if (shared.moving) resetStrides(strides); // being put somewhere else is not a stride
    const heard = stride(strides, at.x, at.y, at.z, keys.run);
    if (heard === "land") cue("land");
    else if (heard === "step") cue((typeof path === "function" ? path(at.x, at.z) : path && pathShade(at.x, at.z, path) >= 0.5) ? "stepPath" : "stepGrass");
  });

  return (
    <group ref={group}>
      <group ref={lifted}>
        <ModelGuard group="hero" fallback={<Figure />}>
          <Hero castShadow={!blobShadow} speed={speed} />
        </ModelGuard>
      </group>
      {blobShadow ? (
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.02, 0]}>
          <circleGeometry args={[0.55, 16]} />
          <meshBasicMaterial color={colours.outline} transparent opacity={0.3} depthWrite={false} />
        </mesh>
      ) : null}
    </group>
  );
}
