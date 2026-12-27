// The four still people (S314-AC1, plan decision 4): one file, one batch, one draw, the same in every town. They carry
// no fact. Behind their own guard, so a slow or failed file leaves no figure, and `onDrawn` says when they stand: only
// then are they solid (S314-AC5).
import { useLoader } from "@react-three/fiber";
import { useEffect } from "react";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { MODEL_FILES } from "../engine/assets/modelFiles";
import NodeClone from "../engine/assets/NodeClone";
import StaticBatch from "../engine/assets/StaticBatch";
import type { PersonSpot } from "../engine/place/townSpots";
import { ModelGuard } from "./ModelGuard";

interface PeopleProps {
  /** Who stands where. */
  people: readonly PersonSpot[];
  /** Desktop only: a phone has no shadow map. */
  shadows: boolean;
  /** True once the figures have drawn, false when they leave. */
  onDrawn: (drawn: boolean) => void;
}

/** No outline, unlike the hero: the phone's fullest yard has no draw left for one (S314 spec, log 4). */
function Figures({ people, shadows, onDrawn }: PeopleProps) {
  const gltf = useLoader(GLTFLoader, MODEL_FILES.people.url);
  useEffect(() => {
    onDrawn(true);
    return () => onDrawn(false);
  }, [onDrawn]);
  return (
    <StaticBatch>
      {people.map((p) => (
        <NodeClone key={p.id} source={gltf.scene} name={p.id} scale={1} position={[p.x, 0, p.z]} rotation={[0, p.turn, 0]} castShadow={shadows} receiveShadow={shadows} />
      ))}
    </StaticBatch>
  );
}

export function People(props: PeopleProps) {
  return (
    <ModelGuard group="people" fallback={null}>
      <Figures {...props} />
    </ModelGuard>
  );
}
