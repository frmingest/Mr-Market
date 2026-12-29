// The owner's own panels, held together for the page: his whys and the form that pins one (S104), the Book of Wisdom
// and the look back (S108), and each tower's business (S323). OwnerPanels draws them; the page only opens them and knows when one is open.
import { useCallback, useMemo } from "react";
import { lookBackView } from "./lookBackLogic";
import { useBook } from "./useBook";
import { useBusinesses } from "./useBusinesses";
import { useLookBack } from "./useLookBack";
import { useWhys } from "./useWhys";
import type { WorldLoad } from "./worldLoad";

export function useOwnerPanels(load: WorldLoad) {
  const why = useWhys(load);
  const book = useBook();
  const business = useBusinesses(load);
  const look = useLookBack(why.whys, why.lookedBack, book.newPage);
  const { at, close: closeLook } = look;
  const { open: openWhy } = why;
  const lookView = useMemo(
    () => (at ? lookBackView(at, load.kind === "ready" ? load.world.towers.find((t) => t.id === at.why.company)?.wall : undefined) : null),
    [at, load],
  );
  /** From a look back that broke, on to a new why for the same company. */
  const newWhyFromLook = useCallback(() => {
    if (at === null) return;
    closeLook();
    openWhy(at.why.company, at.name);
  }, [at, closeLook, openWhy]);
  /** The why form, the look back or the business panel stands over a tower's card. */
  const overCard = why.formFor !== null || at !== null || business.panel !== null;
  return { why, business, book, look, lookView, newWhyFromLook, overCard, anyOpen: overCard || book.isOpen };
}

export type OwnerPanelsState = ReturnType<typeof useOwnerPanels>;
