// The world page: the town on a canvas, the start policy around it (S301-AC13, AC2, AC14 floor).
// It wires; the rules sit in engine/ and the drawing in the other files here. No file in world/ holds a number
// that is a fact. Under 300 lines (3D standard rule 40).
import { useEffect, useMemo, useState } from "react";
import { chooseTier } from "../engine/tier/tier";
import { shellWords } from "../data/words/shell";
import { GuideLine } from "../hud/GuideLine";
import { PlainViewButton } from "../hud/PlainViewButton";
import { PracticeBadge } from "../hud/PracticeBadge";
import { PlainPage } from "../plain/PlainPage";
import { UploadHoldings } from "../hud/UploadHoldings";
import { showUpload } from "../hud/uploadLogic";
import { courtyardWords } from "../places/courtyard/words";
import { landWords } from "../places/holding-land/words";
import { BuildingPanel } from "./BuildingPanel";
import { DevTools } from "./DevTools";
import { shared } from "./hookBridge";
import { LandHud } from "./land/LandHud";
import { landPage } from "./land/landLogic";
import { LANDS_OPEN } from "./landsOpen";
import { LiveName } from "./LiveName";
import { OwnerPanels } from "./OwnerPanels";
import { PlaceCover } from "./PlaceCover";
import { inDrawScale } from "./towerLayout";
import { townPlain } from "./townPlainLogic";
import { towerMarks } from "./markParts";
import { useCardLines } from "./useCardLines";
import { useCart } from "./useCart";
import { useGuideNear } from "./useGuideNear";
import { useOwnerPanels } from "./useOwnerPanels";
import { useReach } from "./useReach";
import { useSpeedCheck } from "./useSpeedCheck";
import { useStart } from "./useStart";
import { useTownPlace } from "./useTownPlace";
import { WorldCanvas } from "./WorldCanvas";
import { WorldHint } from "./WorldHint";
import { WorldLabel } from "./WorldLabel";
import { YardHud } from "./YardHud";
import "./world.css";

const figureSpot = () => ({ x: shared.mover.x, z: shared.mover.z });

export default function WorldPage() {
  const tier = useMemo(() => chooseTier({ coarsePointer: window.matchMedia("(pointer: coarse)").matches }), []);
  const { place, name, waiting, failed: shut, cannotDraw, load, refetch, town } = useTownPlace(tier); // S319: yard or courtyard
  const { spots } = place;
  const { view, open, toggle, plain, armed, attempt, failed, ready, step, setStep, picture, gaveUp } = useStart(spots.arrival);
  const own = useOwnerPanels(load); // S104, S108: his whys, the Book and the look back
  const { whys, open: openWhy } = own.why;
  const { open: openLook } = own.look;
  const [covered, setCovered] = useState(false); // S905: a panel from the Menu covers the page
  const plainTown = useMemo(() => townPlain(load, whys), [load, whys]);
  const { guideSees, nearNow, nearChanged, watchNear } = useGuideNear(load, town, figureSpot);
  const { cart, slate, whatChanged, cardShown, plainCart } = useCart(load);
  // What he stands next to, the land, the tower card and what is open by it (S314 plan decision 8).
  const reach = useReach({ where: figureSpot, spots, load, town, plain, cart: cart.tower?.id ?? null });
  const { shapes, panels, storm, stands, land, onLand, near, inside, card, closeCard, knock, cardExtra, fourDays, closeFourDays, spotOpen, setSpotOpen, peopleDrawn, setPeopleDrawn, marks: reports } = reach;
  // S319: marks stand on the towers as they are drawn, inside a group of the town's scale.
  const drawn = useMemo(() => inDrawScale(town.layout.placed, spots.towers.scale), [town, spots]);
  const rings = useMemo(() => towerMarks(drawn, reports), [drawn, reports]); // S112
  useEffect(() => void (shared.cart = land.facts?.look ?? cart.look ?? "none"), [cart, land.facts]);
  const viewHint = tier === "phone" ? (onLand ? landWords : shellWords).viewHintPhone : shellWords.viewHintDesktop;
  const modal = own.anyOpen || covered || inside.open !== null; // over the yard and the Plain view alike: no other key acts
  const { cardWhy, marks, cardMarks, reportRows, writeWhy, lookBack } = useCardLines({ whys, placed: drawn, card, reports, openWhy, openLook });
  useEffect(() => {
    shared.knocked = card?.id ?? null;
    shared.formOpen = modal;
    // A phone's stick hides under a card or a panel; its wish is let go so the hero stops (plan decision 7).
    if (card !== null || fourDays || spotOpen || modal) shared.stick.x = shared.stick.z = 0;
  }, [card, fourDays, spotOpen, modal]);
  const check = useSpeedCheck({ plain, away: onLand || land.busy || waiting, form: modal });

  const yard = (
    <main className={`world${onLand ? " world-land" : ""}${land.busy ? " world-moving" : ""}`}>
      {land.name === null && name === "" ? null : <WorldLabel name={land.name ?? name} />}
      {/* The picture-lost line stands where the hints are, and they say nothing useful without a picture or behind a land's card. */}
      {picture.lost || land.failed || spotOpen || waiting ? null : <WorldHint view={near === null && land.spot === null ? viewHint : null} />}
      {(town.line || shut) && !onLand ? (
        <p className="world-town-line" data-testid="town-line">
          {shut ? <span role="status">{courtyardWords.failed} </span> : null}
          {town.line}
        </p>
      ) : null}
      {waiting ? (
        <p className="world-town-line" role="status" data-testid="opening-line">
          {courtyardWords.opening}
        </p>
      ) : null}
      {armed && !shared.failStart && !waiting ? (
        <WorldCanvas
          guardKey={`${attempt}-${picture.drawing}`}
          onFail={failed}
          onReady={ready}
          tier={tier}
          step={step}
          onStep={setStep}
          watch={picture.watch}
          name={land.name ?? name}
          viewHint={viewHint}
          practice={town.practice}
          speedCheck={check.speed === "running" ? { start: spots.arrival, round: place.round, onEnd: check.end } : null}
          scene={{
            spots,
            towers: town.layout,
            cart: cart.look,
            whyMarks: marks,
            towerMarks: rings,
            buildings: shapes,
            storm: storm.on,
            peopleDrawn,
            onPeopleDrawn: setPeopleDrawn,
            courtyard: place.id === "courtyard",
            onCourtyardFail: cannotDraw,
            land: land.id,
            facts: land.facts,
            whys,
            move: land.move,
            onDrawn: land.sceneDrawn,
            onPlace: land.placeHero,
            onFail: land.cannotShow,
            near: town.layout.placed,
            onNear: nearChanged,
          }}
        />
      ) : null}
      <PlaceCover phase={land.phase} onSkip={land.skip} />
      <YardHud
        onLand={onLand}
        busy={land.busy}
        spots={land.tower ? <LandHud tower={land.tower} spot={land.spot} phone={tier === "phone"} keysOff={modal} onGoOut={land.goOut} onPanel={setSpotOpen} /> : null}
        spotOpen={spotOpen}
        takeFocus={land.focusKnock}
        onFocused={land.knockFocused}
        placed={town.layout.placed}
        where={figureSpot}
        slate={slate}
        whatChanged={whatChanged}
        onCardState={cardShown}
        nearName={near?.name ?? null}
        phone={tier === "phone"}
        nearKind={near?.kind}
        onKnock={near !== null && near.kind !== "tower" ? inside.lookIn : knock}
        lookingIn={inside.open !== null}
        card={card}
        onCloseCard={closeCard}
        cardExtra={cardExtra}
        cardWhy={cardWhy}
        cardMarks={cardMarks}
        cardBusiness={card ? own.business.of(card.id, card.title) : null}
        onWhy={writeWhy}
        fourDays={fourDays}
        onCloseFourDays={closeFourDays}
        onLookBack={lookBack}
        covered={own.overCard}
        modal={modal}
      />
    </main>
  );

  // One tree shape for every view, so the control keeps focus and the live region keeps its one announcement.
  return (
    <>
      {plain ? <PlainPage opening={name === "" ? courtyardWords.opening : null} placeId={name === courtyardWords.name ? "courtyard" : "practice-yard"} town={plainTown} marks={reportRows} cart={plainCart} fourDays={town.practice} onWhy={openWhy} onLookBack={openLook} buildings={stands} inside={inside} land={land.tower ? landPage(land.tower) : null} onLand={LANDS_OPEN ? land.goIn : undefined} onBack={land.goOut} businessOf={own.business.of} /> : yard}
      {inside.open ? <BuildingPanel building={inside.open} panels={panels} storm={storm} phone={tier === "phone"} onClose={inside.close} /> : null}
      {view === "world" && !onLand ? <GuideLine town={guideSees} nearNow={nearNow} watchNear={watchNear} plainOpen={open === "plain"} /> : null}
      {view === "world" ? <PlainViewButton open={open === "plain"} onToggle={toggle} keysOff={modal} /> : null}
      {/* The Menu stays in the yard (S103); it is there without 3D too (S108-AC5). */}
      {onLand ? null : <UploadHoldings show={showUpload({ kind: load.kind, mode: load.kind === "ready" ? load.world.mode : undefined })} onStored={refetch} onCover={setCovered} onBook={own.book.open} />}
      <OwnerPanels panels={own} />
      {/* One live region for both views, so a screen reader hears why the Plain view opened by itself. */}
      <p className="world-lost" role="status" data-testid="picture-lost">
        {gaveUp ? shellWords.pictureGone : picture.lost ? shellWords.pictureLost : land.failed ? landWords.failed : null}
      </p>
      <PracticeBadge show={town.practice} />
      <DevTools check={check} plain={plain} />
      <LiveName name={land.name ?? name} place={land.id ?? ""} />
    </>
  );
}
