// The move between the yard and a company's land, held for the page (S103-AC1, AC2; plan decisions 2, 3 and 13). The
// rules are placeMove.ts and goLogic.ts; this keeps the timers, puts the hero where he should stand, and says what is
// near the gate. The move lives outside the canvas, so a redrawn picture (S312) comes back as the same place.
import { useCallback, useEffect, useLayoutEffect, useMemo, useReducer, useRef, useState } from "react";
import { releaseViewKeys } from "../../engine/camera/view";
import { drawnPose } from "../../engine/move/mover";
import { shellWords } from "../../data/words/shell";
import { PLACE_ID, reducedMotion, screenAspect, shared } from "../hookBridge";
import { towerById } from "../knockLogic";
import { LANDS_OPEN } from "../landsOpen";
import { arrive, gateSpots, isDark, LAND_PLACE_ID, landFacts, leftSpot, putBack, type Drawn, type LandTower, type LeftSpot } from "./goLogic";
import { nearestSpot } from "./landLogic";
import { loadLandScene } from "./loadLandScene";
import { fadeTime, IN_THE_YARD, instantFor, placeMove } from "./placeMove";

export function useLand({
  towers,
  practice,
  failed,
  plain,
  cardId,
}: {
  /** The answer's towers; null while there is no answer. */
  towers: readonly LandTower[] | null;
  /** The practice town: Pip's land has his stall (D-028). */
  practice: boolean;
  /** The world answer failed. */
  failed: boolean;
  /** The Plain view is open: moves are cuts. */
  plain: boolean;
  /** The tower whose card is open, to ask for the land's scene early. */
  cardId: string | null;
}) {
  const [state, dispatch] = useReducer(placeMove, IN_THE_YARD);
  const [drawn, setDrawn] = useState<Drawn>({ move: 0, land: null });
  const dark = isDark(state, drawn);
  const busy = state.phase !== "idle" || dark;
  const tower = useMemo(() => (towers ? towerById(towers, state.land) : null), [towers, state.land]);
  const facts = useMemo(() => (tower ? landFacts(tower, practice) : null), [tower, practice]);
  const keep = facts?.keep ?? null;
  const keepList = useMemo(() => (keep ? [keep] : null), [keep]);
  const left = useRef<LeftSpot | null>(null);
  const cut = () => plain || instantFor(reducedMotion());

  useEffect(() => {
    if (cardId !== null && LANDS_OPEN) loadLandScene().catch(() => {}); // a failed fetch shows when the land is drawn
  }, [cardId]);

  const goIn = (id: string) => {
    if (!LANDS_OPEN || busy || state.land !== null) return;
    left.current = leftSpot(shared.mover, shared.view);
    shared.stick.x = shared.stick.z = 0;
    dispatch({ type: "enter", land: id, instant: cut() });
  };
  // Focus goes back to the Knock button, as after a closed card (S107-AC4).
  const [focusKnock, setFocusKnock] = useState(false);
  const goOut = () => {
    if (busy || state.land === null) return;
    shared.stick.x = shared.stick.z = 0;
    setFocusKnock(true);
    dispatch({ type: "leave", instant: cut() });
  };
  const knockFocused = useCallback(() => setFocusKnock(false), []);
  const skip = useCallback(() => dispatch({ type: "skip" }), []);
  const sceneDrawn = useCallback((move: number, land: string | null) => {
    setDrawn({ move, land });
    dispatch({ type: "ready", move, land });
  }, []);

  // A land whose company the answer no longer has, or whose answer failed, leads home (S103-AC9; the line is T9).
  const target = state.next ?? state.land;
  const lost = target !== null && (failed || (towers !== null && towerById(towers, target) === null));
  useLayoutEffect(() => {
    if (lost) dispatch({ type: "gone", instant: plain || instantFor(reducedMotion()) });
  }, [lost, plain]);

  // The hero is put on his spot by the new scene as it mounts, when the old one is gone: a last frame of the old
  // place must not walk him into its walls or keep. A redrawn picture mounts the same place again and moves nobody.
  const was = useRef<string | null>(null);
  const placeHero = useCallback((land: string | null) => {
    if (land === was.current) return;
    was.current = land;
    if (land !== null) arrive(shared.mover, shared.view, screenAspect());
    else if (left.current) putBack(left.current, shared.mover, shared.view);
    drawnPose(shared.mover, shared.drawn);
    releaseViewKeys(shared.viewKeys);
    shared.place = land !== null ? LAND_PLACE_ID : PLACE_ID;
  }, []);
  useLayoutEffect(() => {
    shared.moving = busy;
    return () => void (shared.moving = false);
  }, [busy]);

  useEffect(() => {
    const ms = fadeTime(state.phase, reducedMotion());
    if (ms === null) return;
    const { move, phase } = state;
    const id = window.setTimeout(() => dispatch({ type: "fadeDone", move, phase: phase as "fadingOut" | "fadingIn" }), ms);
    return () => window.clearTimeout(id);
  }, [state]);

  // Esc skips the fade, and does nothing else: it is caught before any card or panel hears it.
  const fading = state.phase !== "idle";
  useEffect(() => {
    if (!fading) return;
    const down = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      e.preventDefault();
      e.stopImmediatePropagation();
      skip();
    };
    window.addEventListener("keydown", down, true);
    return () => window.removeEventListener("keydown", down, true);
  }, [fading, skip]);

  const [atGate, setAtGate] = useState(false);
  useEffect(() => {
    if (!keep) return setAtGate(false);
    const spots = gateSpots(keep.side);
    const look = () => setAtGate(nearestSpot(shared.mover, spots) === "gate");
    look();
    const id = window.setInterval(look, 100);
    return () => window.clearInterval(id);
  }, [keep]);

  return {
    /** The land you are on; null is the yard. */
    id: state.land,
    /** The company's name on a land; null in the yard. */
    name: state.land === null ? null : tower?.name || shellWords.townUnknown,
    facts,
    keepList,
    phase: dark ? ("loading" as const) : state.phase,
    move: state.move,
    busy,
    atGate: atGate && !busy && keep !== null,
    focusKnock,
    knockFocused,
    goIn,
    goOut,
    skip,
    sceneDrawn,
    placeHero,
  };
}
