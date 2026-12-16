// The practice yard drawn from its plan: S309's sky, ground, four walls, two boxes, the figure, S302's towers and S303's dressing.
// Seven fixed meshes plus the figure's four: a draw each, no instancing needed at this size.
import { useMemo } from "react";
import { colours } from "../engine/look/gameTokens";
import type { Tier } from "../engine/tier/tier";
import { dressingBoxes } from "../places/practice-yard/dressing";
import { yardPlan } from "../places/practice-yard/plan";
import { yardBoxes } from "./colliders";
import type { CartLook } from "./cartLogic";
import { Dressing } from "./Dressing";
import { SkyDome } from "./SkyDome";
import { SUN } from "./skyLook";
import { MrMarket } from "./MrMarket";
import type { TowerLayout } from "./towerLayout";
import { Towers } from "./Towers";
import { Walker } from "./Walker";
import { YardGround } from "./YardGround";

const BOX_HEIGHT = 1.5;

/** The cart's footprint from the yard plan (S101 plan decision 6), as a mover box. */
function cartCollider() {
  const c = yardPlan.cart;
  return { minX: c.x - c.w / 2, maxX: c.x + c.w / 2, minZ: c.z - c.d / 2, maxZ: c.z + c.d / 2 };
}

export function YardScene({
  tier,
  shadowMapSize,
  towers,
  cart = null,
}: {
  tier: Tier;
  shadowMapSize: 0 | 1024;
  towers: TowerLayout;
  /** Mr Market's look (S101); null before the world answer, so no cart and no cart collider yet. */
  cart?: CartLook | null;
}) {
  const boxes = useMemo(() => yardBoxes(yardPlan), []);
  const cartBox = cart !== null && cart !== "unreachable";
  const walkBoxes = useMemo(() => [...boxes, ...towers.boxes, ...dressingBoxes(), ...(cartBox ? [cartCollider()] : [])], [boxes, towers, cartBox]);
  const solid = boxes.length - 4; // the plan's own boxes come first; the four walls follow
  const sun = shadowMapSize > 0;
  return (
    <>
      <color attach="background" args={[colours.sky]} />
      <hemisphereLight args={[colours.sky, colours.ground, 0.9]} />
      <directionalLight
        key={shadowMapSize}
        position={[8, 14, 6]}
        color={colours.sunWarm}
        intensity={SUN.intensity}
        castShadow={sun}
        shadow-mapSize={[shadowMapSize || 1, shadowMapSize || 1]}
        shadow-camera-left={-24}
        shadow-camera-right={24}
        shadow-camera-top={24}
        shadow-camera-bottom={-24}
      />
      <SkyDome />
      <YardGround plan={yardPlan} shadows={tier === "desktop"} />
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
            <meshStandardMaterial color={i < solid ? colours.box : colours.yardStone} />
          </mesh>
        );
      })}
      <Towers placed={towers.placed} shadows={tier === "desktop"} />
      <Dressing shadows={tier === "desktop"} />
      <MrMarket look={cart} shadows={tier === "desktop"} />
      <Walker boxes={walkBoxes} blobShadow={tier === "phone"} />
    </>
  );
}
