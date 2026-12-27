// What the one canvas draws: the yard or the courtyard, or a company's land (S103 plan decision 1). Keyed by place, so the walker, the
// camera (set in place, never flown) and the loading start afresh. The camera is inside the same Suspense, after the
// scene, so its frame always reads what the walker wrote in that frame.
import { useFrame } from "@react-three/fiber";
import { lazy, Suspense, useLayoutEffect, useRef, type ComponentProps } from "react";
import { CameraRig } from "./CameraRig";
import { loadCourtyardScene } from "./courtyard/loadCourtyardScene";
import { LandGuard } from "./land/LandGuard";
import { loadLandScene } from "./land/loadLandScene";
import { NearWatch } from "./NearWatch";
import { YardScene } from "./YardScene";

// Held so a failed fetch can be asked for again: a lazy scene remembers its failure for good.
const scene = { Land: lazy(loadLandScene), Courtyard: lazy(loadCourtyardScene) };
type LandScene = (typeof scene)["Land"];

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
type LandProps = ComponentProps<LandScene>;

export function PlaceScene({
  courtyard,
  onCourtyardFail,
  land,
  facts,
  whys,
  move,
  onDrawn,
  onPlace,
  onFail,
  near,
  onNear,
  ...yard
}: YardProps & {
  /** The town is the great courtyard, not the small yard (S319). */
  courtyard: boolean;
  /** The courtyard's scene could not be fetched or drawn (S319-AC11). */
  onCourtyardFail: () => void;
  /** The land to draw and what its company puts on it; null is the town. */
  land: string | null;
  facts: LandProps["facts"] | null;
  whys: LandProps["whys"];
  move: number;
  onDrawn: (move: number, land: string | null) => void;
  onPlace: (land: string | null) => void;
  /** The land's scene could not be fetched or drawn (S103-AC9). */
  onFail: () => void;
  near: ComponentProps<typeof NearWatch>["placed"];
  onNear: ComponentProps<typeof NearWatch>["onChange"];
}) {
  return (
    <Suspense key={land ?? (courtyard ? "courtyard" : "yard")} fallback={null}>
      {land !== null && facts !== null ? (
        <LandGuard
          onFail={() => {
            scene.Land = lazy(loadLandScene);
            onFail();
          }}
        >
          <scene.Land tier={yard.tier} shadowMapSize={yard.shadowMapSize} facts={facts} whys={whys} />
        </LandGuard>
      ) : (
        <>
          {courtyard ? (
            <LandGuard
              onFail={() => {
                scene.Courtyard = lazy(loadCourtyardScene);
                onCourtyardFail();
              }}
            >
              <scene.Courtyard {...yard} />
            </LandGuard>
          ) : (
            <YardScene {...yard} />
          )}
          <NearWatch placed={near} onChange={onNear} />
        </>
      )}
      <PutHero land={land} onPlace={onPlace} />
      <CameraRig />
      <SecondFrame move={move} land={land} onDrawn={onDrawn} />
    </Suspense>
  );
}
