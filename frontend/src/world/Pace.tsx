// Draws the phone's frames (S312-AC5, plan decision 5). The phone's canvas does not draw by itself; this draws it at the
// rate engine/tier/pace.ts allows. It draws in its own tick: asking with `invalidate()` starts the library's loop only on
// the tick after, and that loop stops after each frame, so a walking 60 Hz phone would draw 30 times a second.
// Desktop never mounts it. Nothing is allocated in the tick (3D rule 6).
import { useThree } from "@react-three/fiber";
import { useEffect } from "react";
import { drawDue, newPace, noteMove, resting, wake, type MoveSample } from "../engine/tier/pace";
import { shared } from "./hookBridge";

export function Pace() {
  const advance = useThree((s) => s.advance);
  useEffect(() => {
    const pace = newPace(performance.now());
    const now: MoveSample = { speed: 0, height: 0, stickX: 0, stickZ: 0, yaw: 0, pitch: 0, distance: 0 };
    let id = 0;
    const tick = (at: number) => {
      id = window.requestAnimationFrame(tick);
      now.speed = Math.hypot(shared.mover.vx, shared.mover.vz);
      now.height = shared.mover.y;
      now.stickX = shared.stick.x;
      now.stickZ = shared.stick.z;
      now.yaw = shared.view.yaw;
      now.pitch = shared.view.pitch;
      now.distance = shared.view.distance;
      noteMove(pace, now, at);
      shared.resting = resting(pace, at);
      if (drawDue(pace, at)) advance(at);
    };
    id = window.requestAnimationFrame(tick);
    const stir = () => wake(pace, performance.now());
    window.addEventListener("pointerdown", stir);
    window.addEventListener("keydown", stir);
    return () => {
      window.cancelAnimationFrame(id);
      window.removeEventListener("pointerdown", stir);
      window.removeEventListener("keydown", stir);
      shared.resting = false;
    };
  }, [advance]);
  return null;
}
