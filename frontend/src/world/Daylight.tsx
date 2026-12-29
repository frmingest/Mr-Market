// The sky's colour and the two lights, the same in every place. Draws nothing of its own. They follow the hour
// on his device (S318), and so do the towers' windows. In a storm (S111, the yard only) the lights darken.
// In a large place the shadow box follows the hero (S319 plan decision 8); the light keeps its direction.
import { useFrame } from "@react-three/fiber";
import { type RefObject, useLayoutEffect, useRef } from "react";
import type { Color, DirectionalLight, HemisphereLight } from "three";
import { placeSun } from "./courtyard/courtyardLook";
import type { Light } from "./dayLight";
import { shared } from "./hookBridge";
import { WINDOW_GLOW } from "./masonryMaterial";
import { paintLight } from "./stormPaint";
import { useDayLight } from "./useDayLight";
import { useStormShade } from "./useStormShade";

/** Keeps the lamp and its target about the hero, each frame: a few sums, nothing made. */
function SunFollow({ sun, light }: { sun: RefObject<DirectionalLight>; light: Light }) {
  useFrame(() => {
    const s = sun.current;
    if (!s) return;
    placeSun(shared.drawn.x, shared.drawn.z, light.at, s.target.position, s.position);
    s.target.updateMatrixWorld();
  });
  return null;
}

export function Daylight({ shadowMapSize, follow = false }: { shadowMapSize: 0 | 1024; follow?: boolean }) {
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
        // Only where the box follows: tall walls under a low sun would otherwise stripe themselves.
        {...(follow ? { "shadow-bias": -0.0004, "shadow-normalBias": 0.05 } : null)}
      />
      {follow ? <SunFollow sun={sun} light={light} /> : null}
    </>
  );
}
