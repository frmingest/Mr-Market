// Keeps the canvas's accessible name current (S301-AC14, S302-AC5): "Practice" joins it once the answer says sample.
import { useThree } from "@react-three/fiber";
import { useEffect } from "react";

export function CanvasName({ name }: { name: string }) {
  const el = useThree((s) => s.gl.domElement);
  useEffect(() => {
    el.setAttribute("aria-label", name);
  }, [el, name]);
  return null;
}
