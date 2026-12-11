// The practice yard drawn from its plan: ground, four walls, two boxes, the figure, S302's towers and S303's dressing.
// Seven fixed meshes plus the figure's four: a draw each, no instancing needed at this size.
import { useMemo } from "react";
import { colours } from "../engine/look/gameTokens";
import type { Tier } from "../engine/tier/tier";
import { dressingBoxes } from "../places/practice-yard/dressing";
import { yardPlan } from "../places/practice-yard/plan";
import { yardBoxes } from "./colliders";
import { Dressing } from "./Dressing";
import type { TowerLayout } from "./towerLayout";
import { Towers } from "./Towers";
import { Walker } from "./Walker";

const BOX_HEIGHT = 1.5;
/** Metres across the land under the horizon (S303-AC3): past the far mountains. */
const OUTER_LAND = 160;

export function YardScene({ tier, shadowMapSize, towers }: { tier: Tier; shadowMapSize: 0 | 1024; towers: TowerLayout }) {
  const boxes = useMemo(() => yardBoxes(yardPlan), []);
  const walkBoxes = useMemo(() => [...boxes, ...towers.boxes, ...dressingBoxes()], [boxes, towers]);
  const solid = boxes.length - 4; // the plan's own boxes come first; the four walls follow
  const sun = shadowMapSize > 0;
  return (
    <>
      <color attach="background" args={[colours.sky]} />
      <hemisphereLight args={[colours.sky, colours.ground, 0.9]} />
      <directionalLight
        key={shadowMapSize}
        position={[8, 14, 6]}
        intensity={1.4}
        castShadow={sun}
        shadow-mapSize={[shadowMapSize || 1, shadowMapSize || 1]}
        shadow-camera-left={-24}
        shadow-camera-right={24}
        shadow-camera-top={24}
        shadow-camera-bottom={-24}
      />
      <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[yardPlan.size, yardPlan.size]} />
        <meshStandardMaterial color={colours.ground} />
      </mesh>
      {/* The land beyond the wall, under S303's horizon, a little lower so the two never fight. Casts and takes no shadow. */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.05, 0]}>
        <planeGeometry args={[OUTER_LAND, OUTER_LAND]} />
        <meshStandardMaterial color={colours.ground} />
      </mesh>
      {boxes.map((b, i) => {
        const h = i < solid ? BOX_HEIGHT : yardPlan.wall.height;
        return (
          <mesh
            key={i}
            position={[(b.minX + b.maxX) / 2, h / 2, (b.minZ + b.maxZ) / 2]}
            castShadow={tier === "desktop"}
            receiveShadow={tier === "desktop"}
          >
            <boxGeometry args={[b.maxX - b.minX, h, b.maxZ - b.minZ]} />
            <meshStandardMaterial color={colours.box} />
          </mesh>
        );
      })}
      <Towers placed={towers.placed} shadows={tier === "desktop"} />
      <Dressing shadows={tier === "desktop"} />
      <Walker boxes={walkBoxes} blobShadow={tier === "phone"} />
    </>
  );
}
