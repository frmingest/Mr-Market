// The sky's colour and the two lights, the same in the yard and on a land. Draws nothing of its own. In a storm (S111,
// the yard only) they darken; with none they hold exactly these values.
import { useRef } from "react";
import type { Color, DirectionalLight, HemisphereLight } from "three";
import { colours } from "../engine/look/gameTokens";
import { SUN } from "./skyLook";
import { paintLight } from "./stormPaint";
import { useStormShade } from "./useStormShade";

export function Daylight({ shadowMapSize }: { shadowMapSize: 0 | 1024 }) {
  const background = useRef<Color>(null);
  const hemi = useRef<HemisphereLight>(null);
  const sun = useRef<DirectionalLight>(null);
  useStormShade((shade) => paintLight(shade, background.current, hemi.current, sun.current));
  return (
    <>
      <color ref={background} attach="background" args={[colours.sky]} />
      <hemisphereLight ref={hemi} args={[colours.sky, colours.ground, 0.9]} />
      <directionalLight
        ref={sun}
        key={shadowMapSize}
        position={[8, 14, 6]}
        color={colours.sunWarm}
        intensity={SUN.intensity}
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
