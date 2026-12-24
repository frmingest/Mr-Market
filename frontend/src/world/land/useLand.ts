// The move between the yard and a company's land, held for the page (S103-AC1, AC2; plan decisions 2, 3 and 13). The
// rules are placeMove.ts and goLogic.ts; this keeps the timers, puts the hero where he should stand, and says which
// spot he stands next to. The move lives outside the canvas, so a redrawn picture (S312) comes back as the same place.
import { useCallback, useEffect, useLayoutEffect, useMemo, useReducer, useRef, useState } from "react";
import { landSpots } from "../../places/holding-land/plan";
import { releaseViewKeys } from "../../engine/camera/view";
import { drawnPose } from "../../engine/move/mover";
import { shellWords } from "../../data/words/shell";
import { PLACE_ID, reducedMotion, screenAspect, shared } from "../hookBridge";
import { towerById } from "../knockLogic";
import { LANDS_OPEN } from "../landsOpen";
import { arrive, isDark, LAND_PLACE_ID, landFacts, leftSpot, lostLand, putBack, type Drawn, type LandTower, type LeftSpot } from "./goLogic";
import { nearestSpot, type SpotId } from "./landLogic";
import { loadLandScene } from "./loadLandScene";
import { fadeTime, IN_THE_YARD, instantFor, placeMove } from "./placeMove";

export function useLand<T extends LandTower>({
  towers,
  practice,
  failed,
  plain,
  cardId,
}: {
  /** The answer's towers; null while there is no answer. */
  towers: readonly T[] | null;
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
  const dark = !plain && isDark(state, drawn); // the Plain view draws no scene to wait for
  const busy = state.phase !== "idle" || dark;
  const tower = useMemo(() => (towers ? towerById(towers, state.land) : null), [towers, state.land]);
  const facts = useMemo(() => (tower ? landFacts(tower, practice) : null), [tower, practice]);
  const keep = facts?.keep ?? null;
  const keepList = useMemo(() => (keep ? [keep] : null), [keep]);
  const left = useRef<LeftSpot | null>(null);
  /** The place last drawn; null is the yard. */
  const was = useRef<string | null>(null);
  /** Gone in anew since the hero was last put down: he starts at the gate, on the same land too. */
  const fresh = useRef(false);
  const cut = () => plain || instantFor(reducedMotion());

  useEffect(() => {
    if (cardId !== null && LANDS_OPEN) loadLandScene().catch(() => {}); // a failed fetch shows when the land is drawn
  }, [cardId]);

  const goIn = (id: string) => {
    if (!LANDS_OPEN || busy || state.land !== null) return;
    if (was.current === null) left.current = leftSpot(shared.mover, shared.view); // still on a land in 3D: the yard's spot is kept
    fresh.current = true;
    shared.stick.x = shared.stick.z = 0;
    dispatch({ type: "enter", land: id, instant: cut() });
  };
  // Focus goes back to the Knock button, as after a closed card (S107-AC4).
  const [focusKnock, setFocusKnock] = useState(false);
  const goOut = () => {
    if (busy || state.land === null) return;
    shared.stick.x = shared.stick.z = 0;
    if (!plain) setFocusKnock(true);
    dispatch({ type: "leave", instant: cut() });
  };
  const knockFocused = useCallback(() => setFocusKnock(false), []);
  const skip = useCallback(() => dispatch({ type: "skip" }), []);
  const sceneDrawn = useCallback((move: number, land: string | null) => {
    setDrawn({ move, land });
    dispatch({ type: "ready", move, land });
  }, []);

  /** The scene could not be fetched or drawn (S103-AC9). */
  const cannotShow = useCallback(() => {
    setFocusKnock(true);
    dispatch({ type: "fail", instant: instantFor(reducedMotion()) });
  }, []);

  // A land whose company the answer no longer has, or whose answer failed, leads home (S103-AC9).
  const lost = lostLand(state, failed, towers);
  useLayoutEffect(() => {
    if (lost) dispatch({ type: "gone", instant: plain || instantFor(reducedMotion()) });
  }, [lost, plain]);
  // The Plain view draws no scene to end a fade with: opened in the middle of a move, the move ends there.
  useLayoutEffect(() => {
    if (plain) dispatch({ type: "settle" });
  }, [plain]);

  // The hero is put on his spot by the new scene as it mounts, when the old one is gone: a last frame of the old
  // place must not walk him into its walls or keep. A redrawn picture mounts the same place again and moves nobody.
  const placeHero = useCallback((land: string | null) => {
    if (land === was.current && !(land !== null && fresh.current)) return;
    was.current = land;
    fresh.current = false;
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

  const [spot, setSpot] = useState<SpotId | null>(null);
  useEffect(() => {
    if (!keep) return setSpot(null);
    const spots = landSpots(keep.side);
    const look = () => setSpot(nearestSpot(shared.mover, spots));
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
    /** The company you stand on the land of; null in the yard. */
    tower,
    /** The last land could not be shown; the next move clears it. */
    failed: state.failed,
    /** The spot next to the hero; the door's plate is the yard's Knock. */
    spot: busy || keep === null || spot === "door" ? null : spot,
    focusKnock,
    knockFocused,
    goIn,
    goOut,
    skip,
    cannotShow,
    sceneDrawn,
    placeHero,
  };
}
