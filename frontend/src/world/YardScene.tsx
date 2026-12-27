// The practice yard drawn from its plan: S309's sky, ground, four walls, two boxes, the figure, S302's towers and S303's dressing.
// The four walls are one fixed mesh (S111-AC10); S301's two boxes draw as S309's cargo piles in the props batch, or as plain boxes
// while that file loads or if it fails.
import { useEffect, useMemo } from "react";
import type { Box } from "../engine/move/mover";
import { colours } from "../engine/look/gameTokens";
import type { TownSpots } from "../engine/place/townSpots";
import type { Tier } from "../engine/tier/tier";
import { CARGO, DRESSING, dressingBoxes, type DressingPiece } from "../places/practice-yard/dressing";
import { peopleBoxes } from "../places/practice-yard/people";
import { yardPlan } from "../places/practice-yard/plan";
import { yardBoxes } from "./colliders";
import { reducedMotion } from "./hookBridge";
import { Rain } from "./Rain";
import { rainFalls } from "./stormLook";
import { StormContext } from "./useStormShade";
import type { Mark } from "./markParts";
import { TowerMarks } from "./TowerMarks";
import { wallsGeometry } from "./wallsGeometry";
import type { CartLook } from "./cartLogic";
import { Daylight } from "./Daylight";
import { Dressing } from "./Dressing";
import { SkyDome } from "./SkyDome";
import { cartBoxes } from "./cartParts";
import { MrMarket } from "./MrMarket";
import { People } from "./People";
import type { BuildingShape } from "./marketParts";
import type { TowerLayout } from "./towerLayout";
import { Towers } from "./Towers";
import { Walker } from "./Walker";
import { WhyMarks } from "./WhyMarks";
import type { WhyMark } from "./whyMarks";
import { YardBuildings } from "./YardBuildings";
import { YardGround } from "./YardGround";

const BOX_HEIGHT = 1.5;
/** The dressing and the two boxes' cargo piles, joined by file. */
const PIECES: readonly DressingPiece[] = [...DRESSING, ...CARGO];
const NO_MARKS: readonly WhyMark[] = [];
const NO_TOWER_MARKS: readonly Mark[] = [];

/** S301's two boxes as plain shapes: drawn only while the props file loads or after it fails (S309-AC6). */
function PlainBoxes({ boxes, shadows }: { boxes: readonly Box[]; shadows: boolean }) {
  return (
    <>
      {boxes.map((b) => (
        <mesh
          key={`${b.minX},${b.minZ}`}
          position={[(b.minX + b.maxX) / 2, BOX_HEIGHT / 2, (b.minZ + b.maxZ) / 2]}
          castShadow={shadows}
          receiveShadow={shadows}
        >
          <boxGeometry args={[b.maxX - b.minX, BOX_HEIGHT, b.maxZ - b.minZ]} />
          <meshStandardMaterial color={colours.box} />
        </mesh>
      ))}
    </>
  );
}

/** The four walls in one draw. */
function Walls({ walls, shadows }: { walls: readonly Box[]; shadows: boolean }) {
  const geometry = useMemo(() => wallsGeometry(walls, yardPlan.wall.height), [walls]);
  useEffect(() => () => geometry.dispose(), [geometry]);
  return (
    <mesh geometry={geometry} castShadow={shadows} receiveShadow={shadows}>
      <meshStandardMaterial color={colours.yardStone} />
    </mesh>
  );
}

export function YardScene({
  spots,
  tier,
  shadowMapSize,
  towers,
  cart = null,
  whyMarks = NO_MARKS,
  towerMarks = NO_TOWER_MARKS,
  buildings = null,
  peopleDrawn,
  onPeopleDrawn,
  storm = false,
}: {
  /** Where the cart, the people and the rest stand. The walls, ground and path are the yard's own. */
  spots: TownSpots;
  tier: Tier;
  shadowMapSize: 0 | 1024;
  towers: TowerLayout;
  /** Mr Market's look (S101); null before the world answer, so no cart and no cart collider yet. */
  cart?: CartLook | null;
  /** The poles and flags (S104); none in the practice town and until the whys are read. */
  whyMarks?: readonly WhyMark[];
  /** The ravens and returns rings (S112), one for each drawn tower. */
  towerMarks?: readonly Mark[];
  /** The marketplace (S109) and the library (S110); null in the practice town and until the town is known. */
  buildings?: BuildingShape | null;
  /** The people are solid only while they are drawn; the page keeps the word, as the plate needs it too (S314-AC5). */
  peopleDrawn: boolean;
  onPeopleDrawn: (drawn: boolean) => void;
  /** He rang the bell and chose a fall (S111-AC3): darker sky and rain. Nothing else in the yard is told. */
  storm?: boolean;
}) {
  const boxes = useMemo(() => yardBoxes(yardPlan), []);
  const walkBoxes = useMemo(() => [...boxes, ...towers.boxes, ...dressingBoxes(), ...peopleBoxes(spots.people, peopleDrawn), ...cartBoxes(cart, spots.cart), ...(buildings?.boxes ?? [])], [spots, boxes, towers, peopleDrawn, cart, buildings]);
  const solid = boxes.length - 4; // the plan's own boxes come first; the four walls follow
  const walls = useMemo(() => boxes.slice(solid), [boxes, solid]);
  return (
    <StormContext.Provider value={storm}>
      <Daylight shadowMapSize={shadowMapSize} />
      <SkyDome />
      <YardGround plan={yardPlan} shadows={tier === "desktop"} />
      <Walls walls={walls} shadows={tier === "desktop"} />
      <Towers placed={towers.placed} shadows={tier === "desktop"} />
      <WhyMarks marks={whyMarks} />
      <TowerMarks marks={towerMarks} shadows={tier === "desktop"} />
      <YardBuildings shapes={buildings} />
      <Dressing pieces={PIECES} shadows={tier === "desktop"} boxes={<PlainBoxes boxes={boxes.slice(0, solid)} shadows={tier === "desktop"} />} />
      <People people={spots.people} shadows={tier === "desktop"} onDrawn={onPeopleDrawn} />
      <MrMarket look={cart} shadows={tier === "desktop"} at={spots.cart} />
      <Walker boxes={walkBoxes} blobShadow={tier === "phone"} path={yardPlan} />
      {rainFalls(storm, reducedMotion()) ? <Rain /> : null}
    </StormContext.Provider>
  );
}
