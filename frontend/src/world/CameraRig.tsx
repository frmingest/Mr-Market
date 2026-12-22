// The camera follows the hero as in Aladdin (S310-AC7, AC8; S310 plan decision 6): it eases to the focus (1.5 m above
// the hero's feet) plus the view's offset at rate 14, and looks at the focus, lifted when the view tilts up past level.
// It follows the drawn hero, not the mover's last step, or the whole view shakes (S310-AC12); the Walker, mounted
// before it, writes that spot earlier in the same frame.
// Held view keys change the view each frame. Under reduced or unknown motion, and on a visit's first frame, the camera
// is set in place (no fly-in). The vectors are made once, never in the frame.
import { useFrame } from "@react-three/fiber";
import { useMemo, useRef } from "react";
import { PerspectiveCamera } from "three";
import { FOV, cameraOffset, focusHeight, lookUpHeight, placeCamera, type Vec3 } from "../engine/camera/cameraFit";
import { keyView } from "../engine/camera/view";
import { reducedMotion, shared } from "./hookBridge";

export function CameraRig() {
  const offset = useMemo<Vec3>(() => ({ x: 0, y: 0, z: 0 }), []);
  const target = useMemo<Vec3>(() => ({ x: 0, y: 0, z: 0 }), []);
  const at = useMemo<Vec3>(() => ({ x: 0, y: 0, z: 0 }), []);
  const placed = useRef(false);

  useFrame(({ camera }, delta) => {
    const hero = shared.drawn;
    const v = shared.view;
    const reduced = reducedMotion();
    const focusY = focusHeight(hero.y, reduced); // rises with a jump (S311-AC5)
    keyView(v, shared.viewKeys, delta);
    cameraOffset(v, offset);
    target.x = hero.x + offset.x;
    target.y = focusY + offset.y;
    target.z = hero.z + offset.z;
    at.x = camera.position.x;
    at.y = camera.position.y;
    at.z = camera.position.z;
    placeCamera(at, target, delta, reduced, !placed.current);
    placed.current = true;
    camera.position.set(at.x, at.y, at.z);
    camera.lookAt(hero.x, focusY + lookUpHeight(v.pitch, v.distance), hero.z);
    const cam = camera as PerspectiveCamera;
    if (cam.fov !== FOV) {
      cam.fov = FOV;
      cam.updateProjectionMatrix();
    }
  });
  return null;
}
