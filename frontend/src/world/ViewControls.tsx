// The view by mouse and touch, as in Aladdin (S310-AC3, AC5, AC6; S310 plan decision 7). A left click on the yard
// captures the mouse (pointer lock) and every move then turns the view; Esc lets go (the browser's own). If the browser
// refuses the capture, holding the left button and dragging looks the same way. Each wheel notch comes 0.8 m closer or
// steps back. On a touch screen one finger drags and two pinch; the browser's made-up click after a touch is ignored.
// DOM wiring only, on the yard's canvas: the rules are the pure view and gesture functions. The stick and the HUD
// buttons are their own elements over the canvas, so their clicks and fingers never reach it.
import { useThree } from "@react-three/fiber";
import { useEffect } from "react";
import { dragView, lookView, pinchZoom, wheelStep } from "../engine/camera/view";
import { isTouchEcho, newGesture, newTouches, touchEnd, touchMove, touchStart } from "../engine/camera/viewGestures";
import { shared } from "./hookBridge";

const LEFT = 0;

export function ViewControls() {
  const canvas = useThree((s) => s.gl.domElement);

  useEffect(() => {
    let dragging = false;
    let lastTouch = Number.NEGATIVE_INFINITY;
    const touches = newTouches();
    const gesture = newGesture();

    const mouseDown = (e: MouseEvent) => {
      if (e.button !== LEFT || isTouchEcho(performance.now(), lastTouch)) return;
      dragging = true;
      // Best effort: a browser may refuse, or throw, when the page is not focused; the drag still looks.
      try {
        const asked = canvas.requestPointerLock() as unknown;
        if (asked instanceof Promise) asked.catch(() => {});
      } catch {
        /* the left drag looks instead */
      }
    };
    const mouseMove = (e: MouseEvent) => {
      if (document.pointerLockElement === canvas || dragging) lookView(shared.view, e.movementX, e.movementY);
    };
    const mouseUp = () => {
      dragging = false;
    };
    const down = (e: PointerEvent) => {
      if (e.pointerType !== "touch") return;
      lastTouch = performance.now();
      if (touchStart(touches, e.pointerId, e.clientX, e.clientY)) canvas.setPointerCapture(e.pointerId);
    };
    const move = (e: PointerEvent) => {
      if (e.pointerType !== "touch") return;
      lastTouch = performance.now();
      touchMove(touches, e.pointerId, e.clientX, e.clientY, gesture);
      if (gesture.kind === "drag") dragView(shared.view, gesture.dx, gesture.dy);
      else if (gesture.kind === "pinch") pinchZoom(shared.view, gesture.before, gesture.after);
    };
    const end = (e: PointerEvent) => {
      if (e.pointerType !== "touch") return;
      lastTouch = performance.now();
      touchEnd(touches, e.pointerId);
    };
    const wheel = (e: WheelEvent) => {
      if (e.ctrlKey) return; // a pinch on a trackpad, or Ctrl+wheel page zoom: the browser's, not ours
      e.preventDefault();
      wheelStep(shared.view, e.deltaY);
    };

    canvas.addEventListener("mousedown", mouseDown);
    window.addEventListener("mousemove", mouseMove);
    window.addEventListener("mouseup", mouseUp);
    canvas.addEventListener("pointerdown", down);
    canvas.addEventListener("pointermove", move);
    canvas.addEventListener("pointerup", end);
    canvas.addEventListener("pointercancel", end);
    canvas.addEventListener("lostpointercapture", end);
    canvas.addEventListener("wheel", wheel, { passive: false });
    return () => {
      canvas.removeEventListener("mousedown", mouseDown);
      window.removeEventListener("mousemove", mouseMove);
      window.removeEventListener("mouseup", mouseUp);
      canvas.removeEventListener("pointerdown", down);
      canvas.removeEventListener("pointermove", move);
      canvas.removeEventListener("pointerup", end);
      canvas.removeEventListener("pointercancel", end);
      canvas.removeEventListener("lostpointercapture", end);
      canvas.removeEventListener("wheel", wheel);
      if (document.pointerLockElement === canvas) document.exitPointerLock();
    };
  }, [canvas]);

  return null;
}
