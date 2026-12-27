// The sky's colour and the two lights, the same in the yard and on a land. Draws nothing of its own. They follow the hour
// on his device (S318), and so do the towers' windows. In a storm (S111, the yard only) the lights darken.
import { useLayoutEffect, useRef } from "react";
import type { Color, DirectionalLight, HemisphereLight } from "three";
import { WINDOW_GLOW } from "./masonryMaterial";
import { paintLight } from "./stormPaint";
import { useDayLight } from "./useDayLight";
import { useStormShade } from "./useStormShade";

export function Daylight({ shadowMapSize }: { shadowMapSize: 0 | 1024 }) {
  const background = useRef<Color>(null);
  const hemi = useRef<HemisphereLight>(null);
  const sun = useRef<DirectionalLight>(null);
  const light = useDayLight();
  const repaint = useStormShade((shade) => paintLight(light, shade, background.current, hemi.current, sun.current));
  useLayoutEffect(() => {
    WINDOW_GLOW.value = light.glow;
    repaint();
  }, [light, repaint, shadowMapSize]); // a new shadow size makes a new sun
  return (
    <>
      <color ref={background} attach="background" />
      <hemisphereLight ref={hemi} />
      <directionalLight
        ref={sun}
        key={shadowMapSize}
        castShadow={shadowMapSize > 0}
        shadow-mapSize={[shadowMapSize || 1, shadowMapSize || 1]}
        shadow-camera-left={-24}
        shadow-camera-right={24}
        shadow-camera-top={24}
        shadow-camera-bottom={-24}
      />
    </>
  );
}
