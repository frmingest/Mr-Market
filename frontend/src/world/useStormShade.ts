// The storm as a part of the yard sees it (S111, plan decision 7): the yard says whether there is one, and each part
// that darkens eases to it in its own frame. With no provider, as on a company's land, there is none.
import { useFrame } from "@react-three/fiber";
import { createContext, useContext, useMemo, useRef } from "react";
import { reducedMotion } from "./hookBridge";
import { easeStorm } from "./stormLook";

export const StormContext = createContext(false);

/** Calls `paint` each frame there is any storm, and once more with 0 when it has gone. */
export function useStormShade(paint: (shade: number) => void): void {
  const storm = useContext(StormContext);
  const reduced = useMemo(() => reducedMotion(), [storm]); // read when the storm changes, not in the frame
  const shade = useRef(0);
  const painted = useRef(0);
  useFrame((_, delta) => {
    shade.current = easeStorm(shade.current, storm, delta, reduced);
    if (shade.current === 0 && painted.current === 0) return;
    painted.current = shade.current;
    paint(shade.current);
  });
}
