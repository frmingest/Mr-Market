// The camera follows the figure from behind and above, far enough back that the framing fits in portrait too.
// The offset is the pure `cameraOffset`; the follow is eased by `followStep`, or snapped under reduced motion.
import { useFrame } from "@react-three/fiber";
import { useMemo } from "react";
import { PerspectiveCamera } from "three";
import { cameraOffset, followStep, type Vec2, type Vec3 } from "../engine/camera/cameraFit";
import { reducedMotion, shared } from "./hookBridge";

export const FOV = 50;

export function CameraRig() {
  const offset = useMemo<Vec3>(() => ({ x: 0, y: 0, z: 0 }), []);
  const focus = useMemo<Vec2>(() => ({ x: shared.mover.x, z: shared.mover.z }), []);
  const target = useMemo<Vec2>(() => ({ x: 0, z: 0 }), []);

  useFrame(({ camera, size }, delta) => {
    const m = shared.mover;
    target.x = m.x;
    target.z = m.z;
    if (reducedMotion() !== false) {
      focus.x = m.x;
      focus.z = m.z;
    } else {
      followStep(focus, target, delta);
    }
    cameraOffset(size.width / size.height, FOV, offset);
    camera.position.set(focus.x + offset.x, offset.y, focus.z + offset.z);
    camera.lookAt(focus.x, 0, focus.z);
    const cam = camera as PerspectiveCamera;
    if (cam.fov !== FOV) {
      cam.fov = FOV;
      cam.updateProjectionMatrix();
    }
  });
  return null;
}
