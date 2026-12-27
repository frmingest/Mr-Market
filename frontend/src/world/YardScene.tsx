// The practice yard drawn from its plan: S309's sky, ground, four walls, two boxes, the figure, S302's towers and S303's dressing.
// The four walls are one fixed mesh (S111-AC10); S301's two boxes draw as S309's cargo piles in the props batch, or as plain boxes
// while that file loads or if it fails.
import { useEffect, useMemo } from "react";
import type { Box } from "../engine/move/mover";
import { colours } from "../engine/look/gameTokens";
import type { Tier } from "../engine/tier/tier";
import { CARGO, DRESSING, dressingBoxes, type DressingPiece } from "../places/practice-yard/dressing";
import { yardPlan } from "../places/practice-yard/plan";
import { yardBoxes } from "./colliders";
import { reducedMotion } from "./hookBridge";
import { Rain } from "./Rain";
import { rainFalls } from "./stormLook";
import { StormContext } from "./useStormShade";
import { TownThings, type TownThingsProps, useTownSolids } from "./TownThings";
import { wallsGeometry } from "./wallsGeometry";
import { Daylight } from "./Daylight";
import { Dressing } from "./Dressing";
import { SkyDome } from "./SkyDome";
import { Walker } from "./Walker";
import { YardGround } from "./YardGround";

const BOX_HEIGHT = 1.5;
/** The dressing and the two boxes' cargo piles, joined by file. */
const PIECES: readonly DressingPiece[] = [...DRESSING, ...CARGO];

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

export function YardScene(town: TownThingsProps & { tier: Tier; shadowMapSize: 0 | 1024 }) {
  const { tier, shadowMapSize, storm = false } = town;
  const boxes = useMemo(() => yardBoxes(yardPlan), []);
  const standing = useTownSolids(town);
  const walkBoxes = useMemo(() => [...boxes, ...dressingBoxes(), ...standing], [boxes, standing]);
  const solid = boxes.length - 4; // the plan's own boxes come first; the four walls follow
  const walls = useMemo(() => boxes.slice(solid), [boxes, solid]);
  return (
    <StormContext.Provider value={storm}>
      <Daylight shadowMapSize={shadowMapSize} />
      <SkyDome />
      <YardGround plan={yardPlan} shadows={tier === "desktop"} />
      <Walls walls={walls} shadows={tier === "desktop"} />
      <TownThings {...town} shadows={tier === "desktop"} />
      <Dressing pieces={PIECES} shadows={tier === "desktop"} boxes={<PlainBoxes boxes={boxes.slice(0, solid)} shadows={tier === "desktop"} />} />
      <Walker boxes={walkBoxes} blobShadow={tier === "phone"} path={yardPlan} />
      {rainFalls(storm, reducedMotion()) ? <Rain /> : null}
    </StormContext.Provider>
  );
}
