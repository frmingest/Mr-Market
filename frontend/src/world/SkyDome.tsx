// The sky (S309-AC1, plan decision 1): one ball drawn from the inside, coloured per vertex by skyShade. Unlit, writes no
// depth and takes no fog or shadow, so everything in the yard draws in front of it. One draw. Shows no fact.
// It stands on the camera each frame (a copy, no allocation), so a far zoom on a tall phone never reaches its edge.
import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import { BackSide, BufferAttribute, Color, type Mesh, type MeshBasicMaterial, SphereGeometry } from "three";
import { colours } from "../engine/look/gameTokens";
import { SKY, skyShade } from "./skyLook";
import { paintDome } from "./stormPaint";
import { useStormShade } from "./useStormShade";

export function SkyDome() {
  const geometry = useMemo(() => {
    const g = new SphereGeometry(SKY.radius, SKY.widthSegments, SKY.heightSegments);
    const pos = g.getAttribute("position");
    const rgb = new Float32Array(pos.count * 3);
    const low = new Color(colours.skyHorizon);
    const high = new Color(colours.skyTop);
    const c = new Color();
    for (let i = 0; i < pos.count; i += 1) {
      c.copy(low).lerp(high, skyShade(pos.getY(i)));
      rgb.set([c.r, c.g, c.b], i * 3);
    }
    g.setAttribute("color", new BufferAttribute(rgb, 3));
    return g;
  }, []);
  useEffect(() => () => geometry.dispose(), [geometry]);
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
