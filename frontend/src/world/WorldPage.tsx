// The world page: the practice yard on a canvas, the start policy around it (S301-AC1, AC2, AC7 floor).
// It wires; the rules sit in engine/ and the drawing in the other files here. No file in world/ holds a number
// that is a fact. Under 300 lines (3D standard rule 40).
import { Canvas } from "@react-three/fiber";
import { Component, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { newStartPolicy, type StartPolicy } from "../engine/start/startPolicy";
import { chooseTier, tierSettings } from "../engine/tier/tier";
import { shellWords } from "../data/words/shell";
import { TouchStick } from "../hud/TouchStick";
import { PlainPage } from "../plain/PlainPage";
import { yardWords } from "../places/practice-yard/words";
import { CameraRig, FOV } from "./CameraRig";
import { installTestHook, resetShared, shared } from "./hookBridge";
import { PerfProbe } from "./PerfProbe";
import { YardScene } from "./YardScene";
import "./world.css";

function webglSupported(): boolean {
  try {
    const c = document.createElement("canvas");
    return !!(c.getContext("webgl2") ?? c.getContext("webgl"));
  } catch {
    return false;
  }
}

class StartGuard extends Component<{ onFail: () => void; children: ReactNode }, { failed: boolean }> {
  override state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  override componentDidCatch() {
    this.props.onFail();
  }
  override render() {
    return this.state.failed ? null : this.props.children;
  }
}

export default function WorldPage() {
  const policy = useRef<StartPolicy | null>(null);
  if (!policy.current) policy.current = newStartPolicy({ webgl: webglSupported() });
  const [view, setView] = useState(policy.current.view());
  const [attempt, setAttempt] = useState(0);
  const [step, setStep] = useState(0);
  const tier = useMemo(() => chooseTier({ coarsePointer: window.matchMedia("(pointer: coarse)").matches }), []);
  const settings = tierSettings(tier, step, window.devicePixelRatio);

  useEffect(() => {
    resetShared();
    installTestHook();
  }, []);

  if (view === "plain") return <PlainPage />;

  const failed = () => {
    const next = policy.current!.fail();
    if (next === "plain") setView("plain");
    else setAttempt((n) => n + 1);
  };

  return (
    <main className="world">
      <h1 className="world-name">{yardWords.name}</h1>
      <p className="world-hint">{shellWords.walkHint}</p>
      <StartGuard key={attempt} onFail={failed}>
        <Canvas
          className="world-canvas"
          frameloop="always"
          shadows={tier === "desktop"}
          dpr={settings.dpr}
          onCreated={({ gl }) => gl.domElement.setAttribute("data-tier", tier)}
          camera={{ fov: FOV, near: 0.1, far: 200, position: [0, 15, 12] }}
        >
          <YardScene tier={tier} shadowMapSize={settings.shadowMapSize} />
          <CameraRig />
          <PerfProbe tier={tier} onStep={setStep} onReady={() => policy.current?.ready()} />
        </Canvas>
      </StartGuard>
      {tier === "phone" ? <TouchStick wish={shared.stick} /> : null}
    </main>
  );
}
