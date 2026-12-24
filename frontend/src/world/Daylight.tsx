// The sky's colour and the two lights, the same in the yard and on a land. Draws nothing of its own.
import { colours } from "../engine/look/gameTokens";
import { SUN } from "./skyLook";

export function Daylight({ shadowMapSize }: { shadowMapSize: 0 | 1024 }) {
  return (
    <>
      <color attach="background" args={[colours.sky]} />
      <hemisphereLight args={[colours.sky, colours.ground, 0.9]} />
      <directionalLight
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
