// The yard's dressing, drawn from the pure plan (S303-AC3 to AC6; plan decisions 2 and 8). One file per group, loaded
// behind its own guard so a slow or failed file never holds the yard back. Each group's pieces are joined by material
// into one batch (StaticBatch), so a group costs a draw per material, not one per piece. Dressing carries no fact.
import { useLoader } from "@react-three/fiber";
import { useMemo } from "react";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { withEmbeddedTextures } from "../engine/assets/embeddedTextures";
import { MODEL_FILES } from "../engine/assets/modelFiles";
import NodeClone from "../engine/assets/NodeClone";
import StaticBatch from "../engine/assets/StaticBatch";
import {
  DRESSING,
  type DressingGroup,
  type DressingPiece,
} from "../places/practice-yard/dressing";
import { colours } from "../engine/look/gameTokens";
import { ModelGuard } from "./ModelGuard";

/** Metres across the land under the horizon (S303-AC3; plan decision 4): past the far mountains. */
const OUTER_LAND = 160;

/** The land beyond the wall, a little below the yard's ground so the two never fight. Drawn with the horizon only, so
 * a failed horizon file leaves the yard exactly as it was. One draw; casts and takes no shadow. */
function OuterLand() {
  return (
    <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.05, 0]}>
      <planeGeometry args={[OUTER_LAND, OUTER_LAND]} />
      <meshStandardMaterial color={colours.ground} />
    </mesh>
  );
}

function Group({
  group,
  pieces,
  shadows,
}: {
  group: DressingGroup;
  pieces: readonly DressingPiece[];
  shadows: boolean;
}) {
  const gltf = useLoader(
    GLTFLoader,
    MODEL_FILES[group].url,
    withEmbeddedTextures,
  );
  // Only the stall and the tent cast shadows, and only on desktop (plan decision 8); the horizon receives none.
  const cast = shadows && group === "stall";
  return (
    <>
      {group === "horizon" && <OuterLand />}
      <StaticBatch>
        {pieces.map((p, i) => (
          <NodeClone
            key={i}
            source={gltf.scene}
            name={p.node}
            scale={p.scale}
            position={[p.x, p.y, p.z]}
            rotation={[0, p.turn, 0]}
            castShadow={cast || (shadows && p.node === "tent")}
            receiveShadow={shadows && group !== "horizon"}
          />
        ))}
      </StaticBatch>
    </>
  );
}

export function Dressing({ shadows }: { shadows: boolean }) {
  const groups = useMemo(() => {
    const by = new Map<DressingGroup, DressingPiece[]>();
    for (const p of DRESSING) by.set(p.group, [...(by.get(p.group) ?? []), p]);
    return [...by.entries()];
  }, []);
  return (
    <>
      {groups.map(([group, pieces]) => (
        <ModelGuard key={group} group={group} fallback={null}>
          <Group group={group} pieces={pieces} shadows={shadows} />
        </ModelGuard>
      ))}
    </>
  );
}
