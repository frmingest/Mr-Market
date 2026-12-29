// What the page adds to a tower card and to the towers from the owner's whys (S104, S108) and the ravens and rings
// (S112). It wires; the rules sit in whysLogic, whyMarks and markLines.
import { useCallback, useEffect, useMemo } from "react";
import { shared } from "./hookBridge";
import { markText, plainMarks } from "./markLines";
import type { useReach } from "./useReach";
import { markCounts, whyMarks } from "./whyMarks";
import { whyCard, type WhysLoad } from "./whysLogic";
import type { PlacedTower } from "./towerLayout";

type Reach = ReturnType<typeof useReach>;

export function useCardLines({
  whys,
  placed,
  card,
  reports,
  openWhy,
  openLook,
}: {
  whys: WhysLoad;
  placed: readonly PlacedTower[];
  card: Reach["card"];
  reports: Reach["marks"];
  openWhy: (id: string, title: string) => void;
  openLook: (id: string, title: string) => void;
}) {
  // S104: the owner's why on the card, and the one form that pins it, over the card in the yard.
  const cardWhy = useMemo(() => (card ? whyCard(whys, card.id) : null), [whys, card]);
  const marks = useMemo(() => whyMarks(placed, whys), [placed, whys]);
  useEffect(() => {
    shared.whyMarks = markCounts(marks);
  }, [marks]);
  const cardMarks = useMemo(() => (card ? markText(reports, card.id) : null), [reports, card]); // S112
  const reportRows = useMemo(() => plainMarks(reports), [reports]);
  const writeWhy = useCallback(() => void (card && openWhy(card.id, card.title)), [card, openWhy]);
  // S108: the look back due on that why, over the card.
  const lookBack = useCallback(() => void (card && openLook(card.id, card.title)), [card, openLook]);
  return { cardWhy, marks, cardMarks, reportRows, writeWhy, lookBack };
}
