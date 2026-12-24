// What the one canvas draws: the yard, or a company's land (S103 plan decision 1). Keyed by place, so the walker, the
// camera (set in place, never flown) and the loading start afresh. The camera is inside the same Suspense, after the
// scene, so its frame always reads what the walker wrote in that frame.
import { useFrame } from "@react-three/fiber";
import { lazy, Suspense, useLayoutEffect, useRef, type ComponentProps } from "react";
import { CameraRig } from "./CameraRig";
import { loadLandScene } from "./land/loadLandScene";
import { NearWatch } from "./NearWatch";
import { YardScene } from "./YardScene";

const LandScene = lazy(loadLandScene);

/** Puts the hero on his spot as the scene mounts, before its first frame. */
function PutHero({ land, onPlace }: { land: string | null; onPlace: (land: string | null) => void }) {
  useLayoutEffect(() => onPlace(land), [land, onPlace]);
  return null;
}

/** Says when this scene has drawn: on its second frame, once per move. On a phone, Pace draws those frames. */
function SecondFrame({ move, land, onDrawn }: { move: number; land: string | null; onDrawn: (move: number, land: string | null) => void }) {
  const frames = useRef(0);
  const told = useRef<number | null>(null);
  useFrame(() => {
    if (told.current === move) return;
    frames.current += 1;
    if (frames.current < 2) return;
    frames.current = 0;
    told.current = move;
    onDrawn(move, land);
  });
  return null;
}

type YardProps = ComponentProps<typeof YardScene>;
type LandProps = ComponentProps<typeof LandScene>;

export function PlaceScene({
  land,
  facts,
  whys,
  move,
  onDrawn,
  onPlace,
  near,
  onNear,
  ...yard
}: YardProps & {
  /** The land to draw and what its company puts on it; null is the yard. */
  land: string | null;
  facts: LandProps["facts"] | null;
  whys: LandProps["whys"];
  move: number;
  onDrawn: (move: number, land: string | null) => void;
  onPlace: (land: string | null) => void;
  near: ComponentProps<typeof NearWatch>["placed"];
  onNear: ComponentProps<typeof NearWatch>["onChange"];
}) {
  return (
    <Suspense key={land ?? "yard"} fallback={null}>
      {land !== null && facts !== null ? (
        <LandScene tier={yard.tier} shadowMapSize={yard.shadowMapSize} facts={facts} whys={whys} />
      ) : (
        <>
          <YardScene {...yard} />
          <NearWatch placed={near} onChange={onNear} />
        </>
      )}
      <PutHero land={land} onPlace={onPlace} />
      <CameraRig />
      <SecondFrame move={move} land={land} onDrawn={onDrawn} />
    </Suspense>
  );
}
