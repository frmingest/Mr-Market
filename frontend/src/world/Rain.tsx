// The storm's rain (S111-AC3, plan decision 8): 220 thin streaks in one draw, mounted only in a storm. They stand
// round the camera, and one move a frame drops them all. Nothing is allocated in the frame.
import { useFrame, useThree } from "@react-three/fiber";
import { useEffect, useLayoutEffect, useMemo, useRef } from "react";
import { type InstancedMesh, Matrix4, Vector3 } from "three";
import { colours } from "../engine/look/gameTokens";
import { shared } from "./hookBridge";
import { RAIN, rainDrop, rainStreaks } from "./stormLook";

const LOOP = "rain";

export function Rain() {
  const aspect = useThree((s) => s.size.width / s.size.height);
  const streaks = useMemo(() => rainStreaks(aspect), [aspect]);
  const mesh = useRef<InstancedMesh>(null);
  const seconds = useRef(0);
  const ahead = useMemo(() => new Vector3(), []);
  useLayoutEffect(() => {
    const m = mesh.current;
    if (!m) return;
    const at = new Matrix4();
    streaks.forEach(([x, y, z], i) => m.setMatrixAt(i, at.makeTranslation(x, y, z)));
    m.instanceMatrix.needsUpdate = true;
  }, [streaks]);
  useEffect(() => {
    shared.loops.start(LOOP);
    return () => shared.loops.stop(LOOP);
  }, []);
  useFrame(({ camera }, delta) => {
    const m = mesh.current;
    if (!m) return;
    seconds.current += delta;
    camera.getWorldDirection(ahead);
    m.position.set(camera.position.x, camera.position.y + rainDrop(seconds.current), camera.position.z);
    m.rotation.y = Math.atan2(-ahead.x, -ahead.z); // the streaks' wedge stays ahead as he looks round
  });
  return (
    <instancedMesh ref={mesh} args={[undefined, undefined, RAIN.streaks]} frustumCulled={false}>
      <planeGeometry args={[RAIN.width, RAIN.length]} />
      <meshBasicMaterial color={colours.rain} transparent opacity={RAIN.opacity} depthWrite={false} fog={false} toneMapped={false} />
    </instancedMesh>
  );
}
