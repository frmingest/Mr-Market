// The view by mouse (S304-AC5, AC7; S304 plan decision 6): hold the wheel button (the middle button) and drag to turn
// and tilt; scroll to come closer or step back. DOM wiring only, on the yard's canvas: the rules are the pure view
// functions. The browser's own wheel-button scroll (and Linux's middle-click paste) are stopped on the canvas only.
import { useThree } from "@react-three/fiber";
import { useEffect } from "react";
import { dragView, wheelZoom } from "../engine/camera/view";
import { shared } from "./hookBridge";

const MIDDLE = 1;
/** WheelEvent.deltaMode: 0 pixels, 1 lines, 2 pages. Lines and pages are turned into pixels. */
const LINE_PX = 16;
const PAGE_PX = 400;

export function ViewControls() {
  const canvas = useThree((s) => s.gl.domElement);

  useEffect(() => {
    let held: number | null = null;
    let lastX = 0;
    let lastY = 0;

    const down = (e: PointerEvent) => {
      if (e.pointerType !== "mouse" || e.button !== MIDDLE || held !== null) return;
      e.preventDefault();
      held = e.pointerId;
      lastX = e.clientX;
      lastY = e.clientY;
      canvas.setPointerCapture(e.pointerId);
    };
    const move = (e: PointerEvent) => {
      if (e.pointerId !== held) return;
      dragView(shared.view, e.clientX - lastX, e.clientY - lastY);
      lastX = e.clientX;
      lastY = e.clientY;
    };
    const end = (e: PointerEvent) => {
      if (e.pointerId !== held) return;
      held = null;
      if (canvas.hasPointerCapture(e.pointerId)) canvas.releasePointerCapture(e.pointerId);
    };
    // Some browsers start their own wheel-button scroll on mousedown, before or besides pointerdown.
    const stopMiddle = (e: MouseEvent) => {
      if (e.button === MIDDLE) e.preventDefault();
    };
    const wheel = (e: WheelEvent) => {
      if (e.ctrlKey) return; // a pinch on a trackpad, or Ctrl+wheel page zoom: the browser's, not ours
      e.preventDefault();
      const px = e.deltaMode === 1 ? e.deltaY * LINE_PX : e.deltaMode === 2 ? e.deltaY * PAGE_PX : e.deltaY;
      wheelZoom(shared.view, px);
    };

    canvas.addEventListener("pointerdown", down);
    canvas.addEventListener("pointermove", move);
    canvas.addEventListener("pointerup", end);
    canvas.addEventListener("pointercancel", end);
    canvas.addEventListener("lostpointercapture", end);
    canvas.addEventListener("mousedown", stopMiddle);
    canvas.addEventListener("auxclick", stopMiddle);
    canvas.addEventListener("wheel", wheel, { passive: false });
    return () => {
      canvas.removeEventListener("pointerdown", down);
      canvas.removeEventListener("pointermove", move);
      canvas.removeEventListener("pointerup", end);
      canvas.removeEventListener("pointercancel", end);
      canvas.removeEventListener("lostpointercapture", end);
      canvas.removeEventListener("mousedown", stopMiddle);
      canvas.removeEventListener("auxclick", stopMiddle);
      canvas.removeEventListener("wheel", wheel);
    };
  }, [canvas]);

  return null;
}
