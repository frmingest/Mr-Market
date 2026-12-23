// The world page: the practice yard on a canvas, the start policy around it (S301-AC1, AC2, AC7 floor).
// It wires; the rules sit in engine/ and the drawing in the other files here. No file in world/ holds a number
// that is a fact. Under 300 lines (3D standard rule 40).
import { Canvas } from "@react-three/fiber";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { newStartPolicy, type StartPolicy } from "../engine/start/startPolicy";
import { chooseTier, tierSettings } from "../engine/tier/tier";
import { shellWords } from "../data/words/shell";
import { GuideLine } from "../hud/GuideLine";
import { PlainViewButton } from "../hud/PlainViewButton";
import { PracticeBadge } from "../hud/PracticeBadge";
import { nextView, type View } from "../hud/plainViewLogic";
import { PlainPage } from "../plain/PlainPage";
import { cartPlain, slateFor } from "../plain/cartLines";
import type { CardState } from "../hud/WhatChangedCard";
import { UploadHoldings } from "../hud/UploadHoldings";
import { showUpload } from "../hud/uploadLogic";
import { BookPanel } from "../hud/BookPanel";
import { LookBack } from "../hud/LookBack";
import { WhyForm } from "../hud/WhyForm";
import { opensFourDays } from "../places/practice-yard/fourDays";
import { landWords } from "../places/holding-land/words";
import { yardWords } from "../places/practice-yard/words";
import { CanvasName } from "./CanvasName";
import { nearKind } from "./nearestTower";
import type { NearKind } from "./nearWatch";
import { FOV } from "../engine/camera/cameraFit";
import { DevTools } from "./DevTools";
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
import { knockCard, towerById } from "./knockLogic";
import { useBook } from "./useBook";
import { useMarket } from "./useMarket";
import { useNear } from "./useNear";
import { useLookBack } from "./useLookBack";
import { lookBackView } from "./lookBackLogic";
import { useWhys } from "./useWhys";
import { useWorld } from "./useWorld";
import { markCounts, whyMarks } from "./whyMarks";
import { whyCard } from "./whysLogic";
import { WorldHint } from "./WorldHint";
import { WorldLabel } from "./WorldLabel";
import { SpotPlate } from "../hud/SpotPlate";
import { spotPlate } from "./land/landLogic";
import { YardHud } from "./YardHud";
import { cardButtons, onHisStep } from "./land/goLogic";
import { useLand } from "./land/useLand";
import { LANDS_OPEN } from "./landsOpen";
import { PlaceCover } from "./PlaceCover";
import { PlaceScene } from "./PlaceScene";
import { StartGuard, webglSupported } from "./StartGuard";
import "./world.css";

const figureSpot = () => ({ x: shared.mover.x, z: shared.mover.z });

export default function WorldPage() {
  const policy = useRef<StartPolicy | null>(null);
  if (!policy.current) policy.current = newStartPolicy({ webgl: webglSupported() });
  const [view, setView] = useState(policy.current.view());
  const [attempt, setAttempt] = useState(0);
  const [step, setStep] = useState(0);
  const tier = useMemo(() => chooseTier({ coarsePointer: window.matchMedia("(pointer: coarse)").matches }), []);
  const settings = tierSettings(tier, step, window.devicePixelRatio);

  const [armed, setArmed] = useState(false);
  const [open, setOpen] = useState<View>("yard");
  const toggle = useCallback(() => setOpen(nextView), []);
  const forced = view === "world" && armed && open === "yard" && shared.failStart;
  const { load, refetch } = useWorld();
  const town = useMemo(() => townView(load), [load]);
  const { whys, formFor, save, open: openWhy, close: closeWhy, draftOf, keepDraft, pin, lookedBack } = useWhys(load); // S104
  const { isOpen: bookOpen, book, save: pageSave, open: openBook, close: closeBook, openMoods, seen: pageSeen, newPage } = useBook(); // S108
  const { at: lookAt, save: lookSave, open: openLook, close: closeLook, pick } = useLookBack(whys, lookedBack, newPage);
  const [covered, setCovered] = useState(false); // S905: a panel from the Menu covers the page
  const modal = formFor !== null || bookOpen || lookAt !== null || covered; // over the yard and the Plain view alike: no other key acts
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
  const { hall } = useMarket(load); // S109: the marketplace and its stalls, in the real town only
  // Knock on a tower (S107, plan decisions 6 to 9): the tower whose card is open.
  const [knockedId, setKnockedId] = useState<string | null>(null);
  const towers = load.kind === "ready" ? load.world.towers : null;
  // S103: the yard or one company's land; on a land the keep is the only tower to knock on.
  const land = useLand({ towers, failed: load.kind === "failed", plain: open === "plain", cardId: knockedId });
  const onLand = land.id !== null;
  const viewHint = tier === "phone" ? (onLand ? landWords : shellWords).viewHintPhone : shellWords.viewHintDesktop;
  // S311-AC6: the run and the jump are named for screen readers on desktop only; the visible hints add no word.
  const nameHint = tier === "phone" ? `${shellWords.walkHint} ${viewHint}` : `${shellWords.walkHint} ${viewHint} ${shellWords.runHintDesktop} ${shellWords.jumpHintDesktop}`;
  const placed = land.keepList ?? town.layout.placed;
  // What stands next to the hero (S107, plan decision 6; S109): a tower, the keep on a land, or the marketplace.
  const near = useNear(figureSpot, placed, hall !== null && !onLand);
  const nearId = near?.kind === "tower" ? near.id : null;
  const card = useMemo(() => {
    const t = towers ? towerById(towers, knockedId) : null;
    return t ? knockCard(t, onHisStep(onLand, cart.tower?.id ?? null, t.id)) : null;
  }, [towers, knockedId, cart, onLand]);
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
  const cardExtra = cardButtons({
    open: LANDS_OPEN,
    onLand,
    goIn: () => {
      if (card) land.goIn(card.id);
      closeCard();
    },
    goOut: () => {
      closeCard();
      land.goOut();
    },
    other: opensFourDays(card?.id, town.practice) ? { label: yardWords.fourDays.open, onClick: openFourDays } : null,
  });
  useEffect(() => (setKnockedId(null), setFourDays(false)), [land.id]); // a place left leaves no card or panel behind
  // S104: the owner's why on the card, and the one form that pins it, over the card in the yard.
  const cardWhy = useMemo(() => (card ? whyCard(whys, card.id) : null), [whys, card]);
  const marks = useMemo(() => whyMarks(town.layout.placed, whys), [town, whys]);
  useEffect(() => {
    shared.whyMarks = markCounts(marks);
  }, [marks]);
  const writeWhy = useCallback(() => void (card && openWhy(card.id, card.title)), [card, openWhy]);
  // S108: the look back due on that why, over the card or the Plain view; from it, a new why.
  const lookBack = useCallback(() => void (card && openLook(card.id, card.title)), [card, openLook]);
  const lookView = useMemo(() => (lookAt ? lookBackView(lookAt, towers?.find((t) => t.id === lookAt.why.company)?.wall) : null), [lookAt, towers]);
  const newWhyFromLook = useCallback(() => {
    if (lookAt === null) return;
    closeLook();
    openWhy(lookAt.why.company, lookAt.name);
  }, [lookAt, closeLook, openWhy]);
  useEffect(() => {
    shared.knocked = card?.id ?? null;
    shared.formOpen = modal;
    // A phone's stick hides under the card; its wish is let go so the hero stops (plan decision 7).
    if (card !== null || fourDays || modal) {
      shared.stick.x = 0;
      shared.stick.z = 0;
    }
  }, [card, fourDays, modal]);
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
  const check = useSpeedCheck({ plain: view === "plain" || open === "plain", away: onLand || land.busy, form: modal });

  // A test can ask for a failed start: it counts as a failed start and draws no frame (S301-AC7, "two starts").
  useEffect(() => {
    if (forced) failed();
  }, [forced, attempt, failed]);

  const yard = (
    <main className={`world${onLand ? " world-land" : ""}${land.busy ? " world-moving" : ""}`}>
      <WorldLabel name={land.name ?? yardWords.name} />
      {/* The picture-lost line stands where the hints are, and they say nothing useful without a picture. */}
      {picture.lost ? null : <WorldHint view={near === null && !land.atGate ? viewHint : null} />}
      {town.line && !onLand ? (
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
            <PlaceScene
              tier={tier}
              shadowMapSize={settings.shadowMapSize}
              towers={town.layout}
              cart={cart.look}
              whyMarks={marks}
              market={hall}
              land={land.id}
              keep={land.keepList?.[0] ?? null}
              whys={whys}
              move={land.move}
              onDrawn={land.sceneDrawn}
              onPlace={land.placeHero}
              near={town.layout.placed}
              onNear={nearChanged}
            />
            {tier === "phone" ? <Pace /> : null}
            <ViewControls />
            {check.speed === "running" ? <SpeedRunner onEnd={check.end} /> : null}
            <CanvasName name={canvasName(land.name ?? yardWords.name, nameHint, town.practice ? shellWords.practice : undefined)} />
            <PerfProbe tier={tier} onStep={setStep} onReady={() => policy.current?.ready()} />
          </Canvas>
        </StartGuard>
      ) : null}
      <PlaceCover phase={land.phase} onSkip={land.skip} />
      <YardHud
        onLand={onLand}
        busy={land.busy}
        gate={<SpotPlate plate={land.atGate && !card ? spotPlate("gate", tier === "phone", undefined) : null} onAct={land.goOut} />}
        takeFocus={land.focusKnock}
        onFocused={land.knockFocused}
        placed={town.layout.placed}
        where={figureSpot}
        slate={slate}
        whatChanged={whatChanged}
        onCardState={cardShown}
        nearName={near?.name ?? null}
        phone={tier === "phone"}
        onKnock={nearId === null ? null : knock}
        card={card}
        onCloseCard={closeCard}
        cardExtra={cardExtra}
        cardWhy={cardWhy}
        onWhy={writeWhy}
        fourDays={fourDays}
        onCloseFourDays={closeFourDays}
        onLookBack={lookBack}
        covered={formFor !== null || lookAt !== null}
        modal={modal}
      />
    </main>
  );

  // One tree shape for every view, so the control keeps focus and the live region keeps its one announcement.
  return (
    <>
      {view === "plain" || open === "plain" ? <PlainPage town={plainTown} cart={plainCart} fourDays={town.practice} onWhy={openWhy} onLookBack={openLook} /> : yard}
      {view === "world" && !onLand ? <GuideLine town={guideSees} nearNow={nearNow} watchNear={watchNear} plainOpen={open === "plain"} /> : null}
      {view === "world" ? <PlainViewButton open={open === "plain"} onToggle={toggle} keysOff={modal} /> : null}
      {/* The Menu stays in the yard (S103); it is there without 3D too (S108-AC5). */}
      {onLand ? null : <UploadHoldings show={showUpload({ kind: load.kind, mode: load.kind === "ready" ? load.world.mode : undefined })} onStored={refetch} onCover={setCovered} onBook={openBook} />}
      {bookOpen ? <BookPanel book={book} save={pageSave} onClean={openMoods} onSeen={pageSeen} onClose={closeBook} /> : null}
      {lookView !== null ? <LookBack view={lookView} save={lookSave} onPick={pick} onNewWhy={newWhyFromLook} onClose={closeLook} /> : null}
      {formFor !== null ? (
        <WhyForm key={formFor.id} name={formFor.name} draft={draftOf(formFor.id)} onDraft={(d) => keepDraft(formFor.id, d)} save={save} onPin={(d) => void pin(formFor.id, d)} onClose={closeWhy} />
      ) : null}
      {/* One live region for both views, so a screen reader hears why the Plain view opened by itself. */}
      <p className="world-lost" role="status" data-testid="picture-lost">
        {gaveUp ? shellWords.pictureGone : picture.lost ? shellWords.pictureLost : null}
      </p>
      <PracticeBadge show={town.practice} />
      <DevTools check={check} plain={view === "plain" || open === "plain"} />
      <LiveName name={land.name ?? yardWords.name} place={land.id ?? ""} />
    </>
  );
}
