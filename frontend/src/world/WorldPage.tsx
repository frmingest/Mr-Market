// The world page: the practice yard on a canvas, the start policy around it (S301-AC1, AC2, AC7 floor).
// It wires; the rules sit in engine/ and the drawing in the other files here. No file in world/ holds a number
// that is a fact. Under 300 lines (3D standard rule 40).
import { Canvas } from "@react-three/fiber";
import { Component, useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { readFrameStats } from "../engine/perf/frameStats";
import { newStartPolicy, type StartPolicy } from "../engine/start/startPolicy";
import { chooseTier, tierSettings } from "../engine/tier/tier";
import { shellWords } from "../data/words/shell";
import { DevOverlay } from "../hud/DevOverlay";
import { SpeedCheck } from "../hud/SpeedCheck";
import { GuideLine } from "../hud/GuideLine";
import { PlainViewButton } from "../hud/PlainViewButton";
import { PracticeBadge } from "../hud/PracticeBadge";
import { nextView, type View } from "../hud/plainViewLogic";
import { PlainPage } from "../plain/PlainPage";
import { cartPlain, slateFor } from "../plain/cartLines";
import type { CardState } from "../hud/WhatChangedCard";
import { UploadHoldings } from "../hud/UploadHoldings";
import { showUpload } from "../hud/uploadLogic";
import { WhyForm } from "../hud/WhyForm";
import { opensFourDays } from "../places/practice-yard/fourDays";
import { yardWords } from "../places/practice-yard/words";
import { CanvasName } from "./CanvasName";
import { nearKind } from "./nearestTower";
import { NearWatch } from "./NearWatch";
import type { NearKind } from "./nearWatch";
import { FOV } from "../engine/camera/cameraFit";
import { CameraRig } from "./CameraRig";
import { ViewControls } from "./ViewControls";
import { canvasName } from "./accessLogic";
import { installTestHook, resetShared, shared } from "./hookBridge";
import { LiveName } from "./LiveName";
import { Pace } from "./Pace";
import { PerfProbe } from "./PerfProbe";
import { townPlain } from "./townPlainLogic";
import { guideTown, townView } from "./townView";
import { cartLook, cartTower } from "./cartLogic";
import { SpeedRunner } from "./SpeedRunner";
import { useLostPicture } from "./useLostPicture";
import { useSpeedCheck } from "./useSpeedCheck";
import { useWhatChanged } from "./useWhatChanged";
import { knockCard, knockTarget, towerById } from "./knockLogic";
import { useWhys } from "./useWhys";
import { useWorld } from "./useWorld";
import { markCounts, whyMarks } from "./whyMarks";
import { whyCard } from "./whysLogic";
import { WorldLabel } from "./WorldLabel";
import { YardHud } from "./YardHud";
import { YardScene } from "./YardScene";
import "./world.css";

const readStats = () => readFrameStats(shared.frameStats);
const figureSpot = () => ({ x: shared.mover.x, z: shared.mover.z });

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
  const viewHint = tier === "phone" ? shellWords.viewHintPhone : shellWords.viewHintDesktop;
  // S311-AC6: the run and the jump are named for screen readers on desktop only; the visible hints add no word.
  const nameHint = tier === "phone" ? `${shellWords.walkHint} ${viewHint}` : `${shellWords.walkHint} ${viewHint} ${shellWords.runHintDesktop} ${shellWords.jumpHintDesktop}`;

  const [armed, setArmed] = useState(false);
  const [open, setOpen] = useState<View>("yard");
  const toggle = useCallback(() => setOpen(nextView), []);
  const forced = view === "world" && armed && open === "yard" && shared.failStart;
  const { load, refetch } = useWorld();
  const town = useMemo(() => townView(load), [load]);
  const { whys, formFor, save, open: openWhy, close: closeWhy, draftOf, keepDraft, pin } = useWhys(load); // S104
  const plainTown = useMemo(() => townPlain(load, whys), [load, whys]);
  // The newcomer's guide (S201): the town's state and what the figure stands next to, by S302's one reach.
  const guideSees = useMemo(() => guideTown(load, town), [load, town]);
  const nearNow = useCallback(() => nearKind(figureSpot(), town.layout.placed), [town]);
  // The frame loop says when that changes, in the frame it happens (plan decision 6); the guide listens while on.
  const nearListener = useRef<((near: NearKind) => void) | null>(null);
  const nearChanged = useCallback((near: NearKind) => nearListener.current?.(near), []);
  const watchNear = useCallback((listen: (near: NearKind) => void) => {
    nearListener.current = listen;
    return () => {
      if (nearListener.current === listen) nearListener.current = null;
    };
  }, []);
  useEffect(() => {
    shared.towerCount = town.towerCount;
  }, [town]);
  // Mr Market's tower and look (S101-AC28): one tower a day, from the answer's own date; the browser judges no amount.
  const cart = useMemo(() => {
    const tower = load.kind === "ready" ? cartTower(load.world.towers, load.world.as_of) : null;
    return { tower, look: cartLook(load.kind, tower) };
  }, [load]);
  useEffect(() => {
    shared.cart = cart.look ?? "none";
  }, [cart]);
  const slate = useMemo(() => slateFor(cart.look, cart.tower), [cart]);
  // S105: one card for the cart's tower when its mood change counts since the last look; the server judges.
  const whatChanged = useWhatChanged(load, cart.tower?.id ?? null);
  const cardShown = useCallback((s: CardState) => void (shared.card = s), []);
  // Knock on a tower (S107, plan decisions 6 to 9): the tower next to the hero, and the one whose card is open.
  const [nearId, setNearId] = useState<string | null>(null);
  const [knockedId, setKnockedId] = useState<string | null>(null);
  useEffect(() => {
    const look = () => setNearId(knockTarget(figureSpot(), town.layout.placed)?.id ?? null);
    look();
    const id = window.setInterval(look, 100);
    return () => window.clearInterval(id);
  }, [town]);
  const towers = load.kind === "ready" ? load.world.towers : null;
  const nearTower = useMemo(() => (towers ? towerById(towers, nearId) : null), [towers, nearId]);
  const card = useMemo(() => {
    const t = towers ? towerById(towers, knockedId) : null;
    return t ? knockCard(t, cart.tower !== null && cart.tower.id === t.id) : null;
  }, [towers, knockedId, cart]);
  // Walking out of reach, or next to another tower, closes the card (S107-AC4).
  useEffect(() => {
    if (knockedId !== null && knockedId !== nearId) setKnockedId(null);
  }, [knockedId, nearId]);
  const knock = useCallback(() => setKnockedId(nearId), [nearId]);
  const closeCard = useCallback(() => setKnockedId(null), []);
  // S102: Pip's card in practice opens Mr Market's four days; the card stays, covered, until the panel closes.
  const [fourDays, setFourDays] = useState(false);
  const openFourDays = useCallback(() => setFourDays(true), []);
  const closeFourDays = useCallback(() => setFourDays(false), []);
  const cardExtra = useMemo(
    () => (opensFourDays(card?.id, town.practice) ? { label: yardWords.fourDays.open, onClick: openFourDays } : null),
    [card?.id, town.practice, openFourDays],
  );
  // S104: the owner's why on the card, and the one form that pins it, over the card in the yard.
  const cardWhy = useMemo(() => (card ? whyCard(whys, card.id) : null), [whys, card]);
  const marks = useMemo(() => whyMarks(town.layout.placed, whys), [town, whys]);
  useEffect(() => {
    shared.whyMarks = markCounts(marks);
  }, [marks]);
  const writeWhy = useCallback(() => void (card && openWhy(card.id, card.title)), [card, openWhy]);
  useEffect(() => {
    shared.knocked = card?.id ?? null;
    shared.formOpen = formFor !== null;
    // A phone's stick hides under the card; its wish is let go so the hero stops (plan decision 7).
    if (card !== null || fourDays || formFor !== null) {
      shared.stick.x = 0;
      shared.stick.z = 0;
    }
  }, [card, fourDays, formFor]);
  // S905: a panel from the Menu covers the yard; the stick hides under it too.
  const [covered, setCovered] = useState(false);
  useEffect(() => {
    if (covered) {
      shared.stick.x = 0;
      shared.stick.z = 0;
    }
  }, [covered]);
  const plainCart = useMemo(() => cartPlain(slate), [slate]);

  useEffect(() => {
    resetShared();
    void installTestHook().then(() => setArmed(true));
  }, []);

  // The Plain view shows no frame, so no frame is known: the hook reads "not ready" until the yard draws again.
  useEffect(() => {
    if (open === "plain") shared.frameStats.reset();
  }, [open]);

  const failed = useCallback(() => {
    const next = policy.current!.fail();
    if (next === "plain") setView("plain");
    else setAttempt((n) => n + 1);
  }, []);

  // S312-AC6: a lost picture the browser keeps is drawn afresh; giving up opens the Plain view for the visit.
  const [gaveUp, setGaveUp] = useState(false);
  const giveUp = useCallback(() => {
    setGaveUp(true);
    setView("plain");
  }, []);
  const picture = useLostPicture(view === "world" && open === "yard", giveUp);

  // S312-AC7: the speed check, offered with the developer view; the runner in the canvas walks and counts.
  const check = useSpeedCheck(view === "plain" || open === "plain", formFor !== null);

  // A test can ask for a failed start: it counts as a failed start and draws no frame (S301-AC7, "two starts").
  useEffect(() => {
    if (forced) failed();
  }, [forced, attempt, failed]);

  const yard = (
    <main className="world">
      <WorldLabel name={yardWords.name} />
      {/* The picture-lost line stands where the hints are, and they say nothing useful without a picture. */}
      {picture.lost ? null : (
        <p className="world-hint">
          {shellWords.walkHint}
          {/* S107-AC1: the view hint steps aside while a plate shows, so the screen gains no words. */}
          {nearTower === null ? (
            <>
              <br />
              {viewHint}
            </>
          ) : null}
        </p>
      )}
      {town.line ? (
        <p className="world-town-line" data-testid="town-line">
          {town.line}
        </p>
      ) : null}
      {armed && !shared.failStart ? (
        <StartGuard key={`${attempt}-${picture.drawing}`} onFail={failed}>
          <Canvas
            className="world-canvas"
            frameloop={tier === "phone" ? "demand" : "always"}
            shadows={tier === "desktop"}
            dpr={settings.dpr}
            onCreated={({ gl }) => {
              gl.domElement.setAttribute("data-tier", tier);
              gl.domElement.setAttribute("role", "img");
              picture.watch(gl.domElement);
            }}
            camera={{ fov: FOV, near: 0.1, far: 200, position: [0, 15, 12] }}
          >
            <YardScene tier={tier} shadowMapSize={settings.shadowMapSize} towers={town.layout} cart={cart.look} whyMarks={marks} />
            <NearWatch placed={town.layout.placed} onChange={nearChanged} />
            <CameraRig />
            {tier === "phone" ? <Pace /> : null}
            <ViewControls />
            {check.speed === "running" ? <SpeedRunner onEnd={check.end} /> : null}
            <CanvasName name={canvasName(yardWords.name, nameHint, town.practice ? shellWords.practice : undefined)} />
            <PerfProbe tier={tier} onStep={setStep} onReady={() => policy.current?.ready()} />
          </Canvas>
        </StartGuard>
      ) : null}
      <YardHud
        placed={town.layout.placed}
        where={figureSpot}
        slate={slate}
        whatChanged={whatChanged}
        onCardState={cardShown}
        nearName={nearTower ? nearTower.name : null}
        phone={tier === "phone"}
        onKnock={knock}
        card={card}
        onCloseCard={closeCard}
        cardExtra={cardExtra}
        cardWhy={cardWhy}
        onWhy={writeWhy}
        fourDays={fourDays}
        onCloseFourDays={closeFourDays}
        formOpen={formFor !== null}
        menuPanelOpen={covered}
      />
    </main>
  );

  // One tree shape for every view, so the control keeps focus and the live region keeps its one announcement.
  return (
    <>
      {view === "plain" || open === "plain" ? <PlainPage town={plainTown} cart={plainCart} fourDays={town.practice} onWhy={openWhy} /> : yard}
      {view === "world" ? <GuideLine town={guideSees} nearNow={nearNow} watchNear={watchNear} plainOpen={open === "plain"} /> : null}
      {view === "world" ? <PlainViewButton open={open === "plain"} onToggle={toggle} keysOff={formFor !== null} /> : null}
      {view === "world" ? <UploadHoldings show={showUpload({ kind: load.kind, mode: load.kind === "ready" ? load.world.mode : undefined })} onStored={refetch} onCover={setCovered} /> : null}
      {formFor !== null ? (
        <WhyForm key={formFor.id} name={formFor.name} draft={draftOf(formFor.id)} onDraft={(d) => keepDraft(formFor.id, d)} save={save} onPin={(d) => void pin(formFor.id, d)} onClose={closeWhy} />
      ) : null}
      {/* One live region for both views, so a screen reader hears why the Plain view opened by itself. */}
      <p className="world-lost" role="status" data-testid="picture-lost">
        {gaveUp ? shellWords.pictureGone : picture.lost ? shellWords.pictureLost : null}
      </p>
      <PracticeBadge show={town.practice} />
      {check.dev && view === "world" && open === "yard" && formFor === null ? <SpeedCheck state={check.speed} onStart={check.start} onStop={check.stop} /> : null}
      <DevOverlay on={check.dev} read={readStats} plain={view === "plain" || open === "plain"} />
      <LiveName name={yardWords.name} />
    </>
  );
}
