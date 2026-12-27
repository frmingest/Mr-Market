// The one canvas and what is drawn in it (S319 plan decision 2): the place's scene, the view's controls, the speed
// check while it runs, the canvas's name and the frame probe, inside the start guard.
import { Canvas } from "@react-three/fiber";
import type { ComponentProps } from "react";
import { FOV } from "../engine/camera/cameraFit";
import { tierSettings, type Tier } from "../engine/tier/tier";
import type { TownSpots } from "../engine/place/townSpots";
import { shellWords } from "../data/words/shell";
import { canvasName } from "./accessLogic";
import { CanvasName } from "./CanvasName";
import { Pace } from "./Pace";
import { PerfProbe } from "./PerfProbe";
import { PlaceScene } from "./PlaceScene";
import { SpeedRunner } from "./SpeedRunner";
import { StartGuard } from "./StartGuard";
import { ViewControls } from "./ViewControls";

export function WorldCanvas({
  guardKey,
  onFail,
  onReady,
  tier,
  step,
  onStep,
  watch,
  name,
  viewHint,
  practice,
  speedCheck,
  scene,
}: {
  /** A new key is a fresh canvas: a second start, or a lost picture drawn again. */
  guardKey: string;
  onFail: () => void;
  onReady: () => void;
  tier: Tier;
  step: number;
  onStep: (step: number) => void;
  watch: (canvas: HTMLCanvasElement) => void;
  /** The place or the land, for the canvas's name. */
  name: string;
  viewHint: string;
  practice: boolean;
  /** Set while a speed check runs: where its path starts, the path, and who hears how it ended. */
  speedCheck: { start: TownSpots["arrival"]; round: ComponentProps<typeof SpeedRunner>["round"]; onEnd: ComponentProps<typeof SpeedRunner>["onEnd"] } | null;
  scene: Omit<ComponentProps<typeof PlaceScene>, "tier" | "shadowMapSize">;
}) {
  const settings = tierSettings(tier, step, window.devicePixelRatio);
  // S311-AC6: the run and the jump are named for screen readers on desktop only; the visible hints add no word.
  const nameHint = tier === "phone" ? `${shellWords.walkHint} ${viewHint}` : `${shellWords.walkHint} ${viewHint} ${shellWords.runHintDesktop} ${shellWords.jumpHintDesktop}`;
  return (
    <StartGuard key={guardKey} onFail={onFail}>
      <Canvas
        className="world-canvas"
        frameloop={tier === "phone" ? "demand" : "always"}
        shadows={tier === "desktop"}
        dpr={settings.dpr}
        onCreated={({ gl }) => {
          gl.domElement.setAttribute("data-tier", tier);
          gl.domElement.setAttribute("role", "img");
          watch(gl.domElement);
        }}
        camera={{ fov: FOV, near: 0.1, far: 200, position: [0, 15, 12] }}
      >
        <PlaceScene {...scene} tier={tier} shadowMapSize={settings.shadowMapSize} />
        {tier === "phone" ? <Pace /> : null}
        <ViewControls />
        {speedCheck ? <SpeedRunner {...speedCheck} /> : null}
        <CanvasName name={canvasName(name, nameHint, practice ? shellWords.practice : undefined)} />
        <PerfProbe tier={tier} onStep={onStep} onReady={onReady} />
      </Canvas>
    </StartGuard>
  );
}
