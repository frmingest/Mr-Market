// The figure: a body and a head, each with a back-face outline (a slightly larger copy drawn inside out).
// Four meshes, four draws. Draws what it is told; the walking lives in Walker.
import { BackSide } from "three";
import { colours } from "../engine/look/gameTokens";

const OUTLINE = 1.08;

export function Figure() {
  return (
    <>
      <mesh position={[0, 0.6, 0]} castShadow>
        <capsuleGeometry args={[0.3, 0.6, 4, 10]} />
        <meshStandardMaterial color={colours.figure} />
      </mesh>
      <mesh position={[0, 0.6, 0]} scale={OUTLINE}>
        <capsuleGeometry args={[0.3, 0.6, 4, 10]} />
        <meshBasicMaterial color={colours.outline} side={BackSide} />
      </mesh>
      <mesh position={[0, 1.4, 0.05]} castShadow>
        <sphereGeometry args={[0.22, 14, 10]} />
        <meshStandardMaterial color={colours.figure} />
      </mesh>
      <mesh position={[0, 1.4, 0.05]} scale={OUTLINE}>
        <sphereGeometry args={[0.22, 14, 10]} />
        <meshBasicMaterial color={colours.outline} side={BackSide} />
      </mesh>
    </>
  );
}
