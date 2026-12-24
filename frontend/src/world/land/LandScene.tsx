// A company's land drawn from its plan (S103-AC1, AC4, AC6, AC14; plan decisions 1, 4, 6, 7 and 9): sky, ground, low
// wall, horizon, plants, the keep, the wall stone, Mr Market's cart and the gate's two posts, with the hero. The keep is the yard's own tower, 1.5 times as large, with its why pole and
// flag: no second look for a wall word, so unknown keeps its scaffold, mist and cloud. Nothing moves but the hero.
import { useMemo } from "react";
import { colours } from "../../engine/look/gameTokens";
import type { Tier } from "../../engine/tier/tier";
import { landPlan } from "../../places/holding-land/plan";
import { yardBoxes } from "../colliders";
import { Daylight } from "../Daylight";
import { Dressing } from "../Dressing";
import { MrMarket } from "../MrMarket";
import { SkyDome } from "../SkyDome";
import { Towers } from "../Towers";
import { Walker } from "../Walker";
import { WhyMarks } from "../WhyMarks";
import type { WhysLoad } from "../whysLogic";
import { YardGround } from "../YardGround";
import { southWall } from "../yardLook";
import { keepMarks, landWalk, type LandFacts } from "./goLogic";
import { WallStone } from "./WallStone";

export default function LandScene({
  tier,
  shadowMapSize,
  facts,
  whys,
}: {
  tier: Tier;
  shadowMapSize: 0 | 1024;
  /** The company's own: keep, stone, pose and dressing (goLogic.landFacts). */
  facts: LandFacts;
  whys: WhysLoad;
}) {
  const shadows = tier === "desktop";
  const { keep } = facts;
  const boxes = useMemo(() => yardBoxes({ size: landPlan.size, wall: landPlan.wall, colliders: landWalk(facts) }), [facts]);
  // The tower at the group's own origin, so the group's scale grows it and not its place.
  const own = useMemo(() => [{ ...keep, x: 0, z: 0 }], [keep]);
  const marks = useMemo(() => keepMarks(keep, whys), [keep, whys]);
  const { x, z, scale } = landPlan.keep;
  const { gate, wall } = landPlan;
  // Drawn, the south wall is open at the gate, so the hero shows there; the mover's south wall is whole.
  const walls = useMemo(() => boxes.slice(-4).flatMap((b) => (b.minZ === landPlan.size / 2 ? southWall(landPlan).map(([minX, maxX]) => ({ ...b, minX, maxX })) : [b])), [boxes]);
  return (
    <>
      <Daylight shadowMapSize={shadowMapSize} />
      <SkyDome />
      <YardGround plan={landPlan} shadows={shadows} />
      {walls.map((b) => (
        <mesh key={`${b.minX},${b.minZ}`} position={[(b.minX + b.maxX) / 2, wall.height / 2, (b.minZ + b.maxZ) / 2]} castShadow={shadows} receiveShadow={shadows}>
          <boxGeometry args={[b.maxX - b.minX, wall.height, b.maxZ - b.minZ]} />
          <meshStandardMaterial color={colours.yardStone} />
        </mesh>
      ))}
      <group position={[x, 0, z]} scale={scale} name="keep">
        <Towers placed={own} shadows={shadows} />
        <WhyMarks marks={marks} />
      </group>
      {[-1, 1].map((side) => (
        <mesh key={side} position={[gate.x + (side * gate.apart) / 2, gate.postHeight / 2, gate.z]} castShadow={shadows} receiveShadow={shadows}>
          <boxGeometry args={[gate.post, gate.postHeight, gate.post]} />
          <meshStandardMaterial color={colours.cartWood} />
        </mesh>
      ))}
      <WallStone stone={facts.stone} batchKey={facts.stoneKey} shadows={shadows} />
      <MrMarket look={facts.look} shadows={shadows} at={landPlan.cart} />
      <Dressing pieces={facts.pieces} shadows={shadows} />
      <Walker boxes={boxes} blobShadow={tier === "phone"} />
    </>
  );
}
