// The camera follows the hero as in Aladdin (S310-AC7, AC8; S310 plan decision 6): it eases to the focus (1.5 m above
// the hero's feet) plus the view's offset at rate 14, and looks at the focus, lifted when the view tilts up past level.
// It follows the drawn hero, not the mover's last step, or the whole view shakes (S310-AC12); the Walker, mounted
// before it, writes that spot earlier in the same frame.
// A place's tall solids bring the camera in along its own line from his head (cameraClear.ts, S310-AC13). The followed
// spot is kept apart from the drawn one, and the view is not written.
// Held view keys change the view each frame. Under reduced or unknown motion, and on a visit's first frame, the camera
// is set in place (no fly-in). The vectors are made once, never in the frame.
import { useFrame } from "@react-three/fiber";
import { useMemo, useRef } from "react";
import { PerspectiveCamera } from "three";
import { FOV, cameraOffset, focusHeight, lookUpHeight, placeCamera, type Vec3 } from "../engine/camera/cameraFit";
import { clearShare, heroHiddenAt, holdShare } from "../engine/camera/cameraClear";
import { keyView } from "../engine/camera/view";
import { reducedMotion, shared } from "./hookBridge";

export function CameraRig() {
  const offset = useMemo<Vec3>(() => ({ x: 0, y: 0, z: 0 }), []);
  const target = useMemo<Vec3>(() => ({ x: 0, y: 0, z: 0 }), []);
  const at = useMemo<Vec3>(() => ({ x: 0, y: 0, z: 0 }), []);
  const head = useMemo<Vec3>(() => ({ x: 0, y: 0, z: 0 }), []);
  const share = useRef(1);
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
    const first = !placed.current;
    placeCamera(at, target, delta, reduced, first);
    placed.current = true;
    head.x = hero.x;
    head.y = focusY;
    head.z = hero.z;
    const clear = clearShare(head, at, shared.sight);
    // Never quite at the head, or the camera has no way to look.
    const t = Math.max(0.02, first ? clear : holdShare(share.current, clear, delta, reduced));
    share.current = t;
    camera.position.set(head.x + (at.x - head.x) * t, head.y + (at.y - head.y) * t, head.z + (at.z - head.z) * t);
    shared.heroHidden = heroHiddenAt(t * Math.hypot(at.x - head.x, at.y - head.y, at.z - head.z));
    // The aim's lift shrinks with the line, so pulling in never turns the view.
    camera.lookAt(hero.x, focusY + lookUpHeight(v.pitch, v.distance) * t, hero.z);
    const cam = camera as PerspectiveCamera;
    if (cam.fov !== FOV) {
      cam.fov = FOV;
      cam.updateProjectionMatrix();
    }
  });
  return null;
}
