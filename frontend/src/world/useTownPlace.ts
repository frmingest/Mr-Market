// Which place the page shows, and its town for the world answer (S319-AC1, AC11; plan decisions 1 and 2). The rule is
// placeChoice.ts; this asks for the courtyard's code when the rule wants it, and remembers how that went. Each place is
// one fixed object for the visit, so nothing that reads its spots redraws by it until the town moves.
import { useCallback, useEffect, useMemo, useState } from "react";
import { ROUND, COURTYARD_ROUND, type Round } from "../engine/perf/speedCheck";
import type { TownSpots } from "../engine/place/townSpots";
import type { Tier } from "../engine/tier/tier";
import { courtyardSpots } from "../places/courtyard/plan";
import { courtyardWords } from "../places/courtyard/words";
import { yardSpots } from "../places/practice-yard/plan";
import { yardWords } from "../places/practice-yard/words";
import { loadCourtyardScene } from "./courtyard/loadCourtyardScene";
import { COURTYARD_OPEN } from "./courtyardOpen";
import { shared } from "./hookBridge";
import { answerOf, choosePlace, type Code } from "./placeChoice";
import { NOT_ASKED, testPlace } from "./testPlace";
import { townView } from "./townView";
import { useWorld } from "./useWorld";

export interface TownPlace {
  readonly id: "yard" | "courtyard";
  readonly name: string;
  readonly spots: TownSpots;
  /** The speed check's fixed path here (S312-AC10). */
  readonly round: Round;
}

const YARD: TownPlace = Object.freeze({ id: "yard", name: yardWords.name, spots: yardSpots, round: ROUND });
export const COURTYARD: TownPlace = Object.freeze({ id: "courtyard", name: courtyardWords.name, spots: courtyardSpots, round: COURTYARD_ROUND });

/** The visit's two places. In a test build `?at=x,z` moves the arrival there, facing as before. */
function visit() {
  // Written out under the mode check, so a release build drops the query.
  const asked = import.meta.env.MODE === "e2e" ? testPlace(window.location.search) : NOT_ASKED;
  const moved = (p: TownPlace): TownPlace => (asked.at ? { ...p, spots: { ...p.spots, arrival: { ...p.spots.arrival, ...asked.at } } } : p);
  return { asked: asked.place, yard: moved(YARD), courtyard: moved(COURTYARD) };
}

export function useTownPlace(tier: Tier) {
  const { load, refetch: askWorld } = useWorld();
  const [{ asked, yard, courtyard }] = useState(visit);
  const [code, setCode] = useState<Code>("loading");
  const choice = choosePlace({ tier, answer: answerOf(load), code, open: COURTYARD_OPEN, asked });

  const wanted = choice.fetch && code === "loading";
  useEffect(() => {
    if (!wanted) return;
    let gone = false;
    loadCourtyardScene().then(
      () => void (gone || setCode("ready")),
      () => void (gone || setCode("failed")),
    );
    return () => void (gone = true);
  }, [wanted]);
  /** The courtyard could not be drawn (S319-AC11). */
  const cannotDraw = useCallback(() => setCode("failed"), []);
  // After an upload the choice is asked again, and a courtyard that failed gets one more try.
  const refetch = useCallback(() => {
    setCode((was) => (was === "failed" ? "loading" : was));
    askWorld();
  }, [askWorld]);

  const place = choice.show === "courtyard" ? courtyard : yard;
  const town = useMemo(() => townView(load, place.spots.towers), [load, place]);
  useEffect(() => void (shared.towerCount = town.towerCount), [town]);
  /** The town's name; "" while nobody knows which town it is. */
  const name = choice.named === null ? "" : choice.named === "courtyard" ? courtyard.name : yard.name;
  return { place, name, waiting: choice.show === "waiting", failed: choice.failed, cannotDraw, load, refetch, town };
}
