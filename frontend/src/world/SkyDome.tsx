// The sky (S309-AC8, plan decision 1): one ball drawn from the inside, coloured per vertex by skyShade. Unlit, writes no
// depth and takes no fog or shadow, so everything in the yard draws in front of it. One draw. Shows no fact.
// It stands on the camera each frame (a copy, no allocation), so a far zoom on a tall phone never reaches its edge.
import { useFrame } from "@react-three/fiber";
import { useEffect, useLayoutEffect, useMemo, useRef } from "react";
import { BackSide, BufferAttribute, type Mesh, type MeshBasicMaterial, SphereGeometry } from "three";
import { SKY } from "./skyLook";
import { paintCorners, paintDome } from "./stormPaint";
import { useDayLight } from "./useDayLight";
import { useStormShade } from "./useStormShade";

export function SkyDome() {
  const geometry = useMemo(() => {
    const g = new SphereGeometry(SKY.radius, SKY.widthSegments, SKY.heightSegments);
    g.setAttribute("color", new BufferAttribute(new Float32Array(g.getAttribute("position").count * 3), 3));
    return g;
  }, []);
  useEffect(() => () => geometry.dispose(), [geometry]);
  const light = useDayLight();
  useLayoutEffect(() => paintCorners(light, geometry), [light, geometry]); // S318: only when the hour's light changes
  const mesh = useRef<Mesh>(null);
  const material = useRef<MeshBasicMaterial>(null);
  useStormShade((shade) => material.current && paintDome(shade, material.current.color)); // S111: darker in a storm
  useFrame(({ camera }) => {
    mesh.current?.position.copy(camera.position);
  });
  return (
    <mesh ref={mesh} geometry={geometry} renderOrder={-1} frustumCulled={false}>
      <meshBasicMaterial ref={material} vertexColors side={BackSide} depthWrite={false} fog={false} toneMapped={false} />
    </mesh>
  );
}
