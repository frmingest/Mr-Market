// The great courtyard drawn from its plan (S319-AC2, AC5, AC6, AC8, AC11; plan decisions 7 to 9): ground, road, wall,
// castle, corner towers, hills, mountains and low plants, under the yard's own sky and light. That scenery reads nothing
// of the world answer. The towers, stalls, bookcase and helpers are the yard's own, drawn by TownThings at the
// courtyard's spots. A model that is slow or fails leaves plain shapes, and he walks the same solids either way.
import { useLoader, useThree } from "@react-three/fiber";
import { useEffect, useLayoutEffect, useMemo } from "react";
import { BoxGeometry, BufferAttribute, Color, type PerspectiveCamera, RingGeometry } from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { withEmbeddedTextures } from "../../engine/assets/embeddedTextures";
import { type DressingPiece, MODEL_FILES } from "../../engine/assets/modelFiles";
import NodeClone from "../../engine/assets/NodeClone";
import StaticBatch from "../../engine/assets/StaticBatch";
import { colours } from "../../engine/look/gameTokens";
import type { Tier } from "../../engine/tier/tier";
import { cornerTowers, courtyardPlan, courtyardSolids, courtyardTall } from "../../places/courtyard/plan";
import { COURTYARD_PLANTS, HILLS_AND_MOUNTAINS } from "../../places/courtyard/trees";
import { Daylight } from "../Daylight";
import { PLACE_ID, reducedMotion, shared } from "../hookBridge";
import { ModelGuard } from "../ModelGuard";
import { Rain } from "../Rain";
import { towersTall } from "../towerLayout";
import { SkyDome } from "../SkyDome";
import { CAMERA_FAR } from "../skyLook";
import { rainFalls } from "../stormLook";
import { TownThings, type TownThingsProps, useTownSolids } from "../TownThings";
import { StormContext } from "../useStormShade";
import { Walker } from "../Walker";
import { grassShade } from "../yardLook";
import { COURTYARD_FAR, onStone, wallBlocks } from "./courtyardLook";
import { keepStonePlace, PAVED_GROUND, WALL_STONEWORK } from "./stoneworkMaterial";

/** Where the grass ends, under the far mountains. */
const GROUND_EDGE = 190;
/** Spokes of the ground's rings: cobbles and grass share them, so no gap shows where they meet. */
const SPOKES = 96;

/** A flat ring about the centre, its corners shaded in patches between two tones. */
function ring(inner: number, outer: number, bands: number, from: string, to: string) {
  const g = new RingGeometry(inner, outer, SPOKES, bands);
  g.rotateX(-Math.PI / 2);
  const pos = g.getAttribute("position");
  const rgb = new Float32Array(pos.count * 3);
  const [a, b, c] = [new Color(from), new Color(to), new Color()];
  for (let i = 0; i < pos.count; i += 1) {
    c.copy(a).lerp(b, grassShade(pos.getX(i), pos.getZ(i)));
    rgb.set([c.r, c.g, c.b], i * 3);
  }
  g.setAttribute("color", new BufferAttribute(rgb, 3));
  return g;
}

/** Cobbles and grass in one mesh, side by side at one height; the road lies on the grass by depth offset. */
function Ground() {
  const ground = useMemo(() => {
    const r = courtyardPlan.cobbleRadius;
    const parts = [ring(0, r, 20, colours.cobble, colours.cobbleDark), ring(r, GROUND_EDGE, 14, colours.groundLight, colours.groundDark)];
    const one = mergeGeometries(parts);
    parts.forEach((p) => p.dispose());
    return one;
  }, []);
  useEffect(() => () => ground.dispose(), [ground]);
  const { halfWidth, from, to } = courtyardPlan.road;
  return (
    <>
      <mesh geometry={ground} receiveShadow>
        <meshStandardMaterial vertexColors roughness={1} {...PAVED_GROUND} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, (from + to) / 2]} receiveShadow>
        <planeGeometry args={[2 * halfWidth, to - from]} />
        <meshStandardMaterial color={colours.groundPath} roughness={1} polygonOffset polygonOffsetFactor={-2} polygonOffsetUnits={-2} />
      </mesh>
    </>
  );
}

/** The wall and the stones along its top, in one draw. */
function Wall({ shadows }: { shadows: boolean }) {
  const geometry = useMemo(() => {
    const parts = wallBlocks().map(({ x, y, z, w, h, d, angle }, i) => keepStonePlace(new BoxGeometry(w, h, d), y + h / 2, i * 7.3).rotateY(angle).translate(x, y + h / 2, z));
    const one = mergeGeometries(parts);
    parts.forEach((p) => p.dispose());
    return one;
  }, []);
  useEffect(() => () => geometry.dispose(), [geometry]);
  return (
    <mesh geometry={geometry} castShadow={shadows} receiveShadow={shadows}>
      <meshStandardMaterial color={colours.courtStone} roughness={0.9} {...WALL_STONEWORK} />
    </mesh>
  );
}

/** The castle and the four corner towers from keep.glb, joined into one draw. */
function Keep({ shadows }: { shadows: boolean }) {
  const gltf = useLoader(GLTFLoader, MODEL_FILES.keep.url, withEmbeddedTextures);
  const { castle, corner } = courtyardPlan;
  return (
    <StaticBatch>
      <NodeClone source={gltf.scene} name="keep" scale={castle.scale} position={[castle.x, 0, castle.z]} castShadow={shadows} receiveShadow={shadows} />
      {cornerTowers().map((t) => (
        <NodeClone key={`${t.x},${t.z}`} source={gltf.scene} name="corner_tower" scale={corner.scale} position={[t.x, 0, t.z]} rotation={[0, t.turn, 0]} castShadow={shadows} receiveShadow={shadows} />
      ))}
    </StaticBatch>
  );
}

/** The same five in plain shapes, on the same ground: while keep.glb loads, and for good if it fails (AC11). */
function PlainKeep({ shadows }: { shadows: boolean }) {
  const { castle, corner } = courtyardPlan;
  const wall = castle.h * 0.65;
  const shaft = corner.h * 0.75;
  return (
    <>
      <mesh position={[castle.x, wall / 2, castle.z]} castShadow={shadows} receiveShadow={shadows}>
        <boxGeometry args={[castle.w, wall, castle.d]} />
        <meshStandardMaterial color={colours.yardStone} />
      </mesh>
      <mesh position={[castle.x, wall + (castle.h - wall) / 2, castle.z]} rotation={[0, Math.PI / 4, 0]} castShadow={shadows}>
        <coneGeometry args={[Math.min(castle.w, castle.d) / Math.SQRT2, castle.h - wall, 4]} />
        <meshStandardMaterial color={colours.castleRoof} flatShading />
      </mesh>
      {cornerTowers().map((t) => (
        <group key={`${t.x},${t.z}`} position={[t.x, 0, t.z]}>
          <mesh position={[0, shaft / 2, 0]} castShadow={shadows} receiveShadow={shadows}>
            <cylinderGeometry args={[t.r, t.r, shaft, 12]} />
            <meshStandardMaterial color={colours.yardStone} flatShading />
          </mesh>
          <mesh position={[0, shaft + (corner.h - shaft) / 2, 0]} castShadow={shadows}>
            <coneGeometry args={[t.r, corner.h - shaft, 12]} />
            <meshStandardMaterial color={colours.castleRoof} flatShading />
          </mesh>
        </group>
      ))}
    </>
  );
}

/** One file's pieces, joined: hills and mountains, or plants. They cast no shadow (3D standard rule 9). */
function Pieces({ group, pieces, shadows }: { group: "horizon" | "plants"; pieces: readonly DressingPiece[]; shadows: boolean }) {
  const gltf = useLoader(GLTFLoader, MODEL_FILES[group].url, withEmbeddedTextures);
  return (
    <StaticBatch>
      {pieces.map((p, i) => (
        <NodeClone key={i} source={gltf.scene} name={p.node} scale={p.scale} position={[p.x, p.y, p.z]} rotation={[0, p.turn, 0]} receiveShadow={shadows} />
      ))}
    </StaticBatch>
  );
}

/** Sees as far as the mountains while the courtyard stands; the yard's far plane comes back after (plan decision 9). */
function FarView() {
  const camera = useThree((s) => s.camera) as PerspectiveCamera;
  useLayoutEffect(() => {
    camera.far = COURTYARD_FAR;
    camera.updateProjectionMatrix();
    return () => {
      camera.far = CAMERA_FAR;
      camera.updateProjectionMatrix();
    };
  }, [camera]);
  return null;
}

export default function CourtyardScene(town: TownThingsProps & { tier: Tier; shadowMapSize: 0 | 1024 }) {
  const { tier, shadowMapSize, storm = false } = town;
  const shadows = tier === "desktop";
  const standing = useTownSolids(town);
  const solids = useMemo(() => [...courtyardSolids, ...standing], [standing]);
  // The camera stays out of the wall, the castle and every tower (S310-AC13).
  const { placed } = town.towers;
  const { scale } = town.spots.towers;
  useEffect(() => {
    shared.sight = [...courtyardTall, ...towersTall(placed, scale)];
    return () => void (shared.sight = []);
  }, [placed, scale]);
  // Said after PutHero's layout effect, which says "the yard" when he comes back from a company's land (S103).
  useEffect(() => void (shared.place = "courtyard"), []);
  useLayoutEffect(() => () => void (shared.place = PLACE_ID), []);
  return (
    <StormContext.Provider value={storm}>
      <FarView />
      <SkyDome />
      <Ground />
      <Wall shadows={shadows} />
      <ModelGuard group="keep" fallback={<PlainKeep shadows={shadows} />}>
        <Keep shadows={shadows} />
      </ModelGuard>
      <ModelGuard group="horizon" fallback={null}>
        <Pieces group="horizon" pieces={HILLS_AND_MOUNTAINS} shadows={false} />
      </ModelGuard>
      <ModelGuard group="plants" fallback={null}>
        <Pieces group="plants" pieces={COURTYARD_PLANTS} shadows={shadows} />
      </ModelGuard>
      <TownThings {...town} shadows={shadows} />
      <Walker boxes={solids} blobShadow={tier === "phone"} path={onStone} />
      {/* After the walker, so the shadow box reads where he is drawn this frame. */}
      <Daylight shadowMapSize={shadowMapSize} follow />
      {rainFalls(storm, reducedMotion()) ? <Rain /> : null}
    </StormContext.Provider>
  );
}
